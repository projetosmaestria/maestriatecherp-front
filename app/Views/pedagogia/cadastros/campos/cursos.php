<?php
/* Cursos (pedagogico.curso e listas): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * As listas (pacotes, disciplinas, condições e empresas) são montadas por public/dist/js/pedagogia/cadastros/curso.js. */
$secao = function (string $id, string $titulo, string $dica, string $corpo, bool $aberta = false) {
    return '<div class="card" id="card_' . $id . '">'
        . '<div class="card-header"><a data-toggle="collapse" href="#secao_' . $id . '" role="button" aria-expanded="' . ($aberta ? 'true' : 'false') . '" aria-controls="secao_' . $id . '">'
        . '<span>' . $titulo . ' <span class="badge badge-light border" id="qtd_' . $id . '"></span> <small class="d-none d-md-inline">· ' . $dica . '</small></span>'
        . '<i class="fas fa-angle-down"></i></a></div>'
        . '<div id="secao_' . $id . '" class="collapse' . ($aberta ? ' show' : '') . '"><div class="card-body pb-1">' . $corpo . '</div></div></div>';
};
$botao = fn(string $id, string $texto) => $leitura ? '' : '<button type="button" class="btn btn-sm btn-outline-primary mb-2" id="btn_add_' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $texto . '</button>';
?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Dados do curso</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-8">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Informática completa" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="sigla" class="obrigatorio">Sigla</label>
                    <input type="text" class="form-control" id="sigla" maxlength="5" autocomplete="off" placeholder="Ex.: INFC" <?= $bloqueio ?>>
                    <div class="ajuda">Até 5 letras ou números; não pode repetir a de outro curso.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="categoria" class="obrigatorio">Categoria</label>
                    <select id="categoria" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">Status marcados como "Curso" no cadastro de Status.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="formato" class="obrigatorio">Formato</label>
                    <select id="formato" class="form-control" <?= $bloqueio ?>>
                        <option value="MODULAR">Modular (por pacotes)</option>
                        <option value="REGULAR">Regular</option>
                    </select>
                    <div class="ajuda">Modular: as disciplinas ficam dentro de pacotes. Regular: só disciplinas.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="tipo_avaliacao" class="obrigatorio">Avaliação</label>
                    <select id="tipo_avaliacao" class="form-control" <?= $bloqueio ?>>
                        <option value="POR PACOTE">Por pacote</option>
                        <option value="POR DISCIPLINA">Por disciplina</option>
                    </select>
                    <div class="ajuda" id="ajuda_avaliacao">Curso regular é sempre avaliado por disciplina.</div>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="idade_minima" class="obrigatorio">Idade mínima</label>
                    <input type="number" class="form-control" id="idade_minima" min="0" max="150" step="1" inputmode="numeric" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="aulas_matricula">Aulas para matrícula</label>
                    <input type="number" class="form-control" id="aulas_matricula" min="0" max="9999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                    <div class="ajuda">Número de aulas usado na matrícula.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="relatorio">Relatório padrão</label>
                    <select id="relatorio" class="form-control" <?= $bloqueio ?>><option value="">Nenhum</option></select>
                    <div class="ajuda">Modelo de contrato impresso para o curso.</div>
                </div>
            </div>
            <div class="col-12">
                <div class="form-group mb-2">
                    <span class="d-block mb-1">Requisitos do aluno</span>
                    <div class="custom-control custom-checkbox custom-control-inline">
                        <input type="checkbox" class="custom-control-input" id="req_fundamental" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="req_fundamental">Ensino fundamental</label>
                    </div>
                    <div class="custom-control custom-checkbox custom-control-inline">
                        <input type="checkbox" class="custom-control-input" id="req_ensinomedio" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="req_ensinomedio">Ensino médio</label>
                    </div>
                    <div class="custom-control custom-checkbox custom-control-inline">
                        <input type="checkbox" class="custom-control-input" id="req_informatica" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="req_informatica">Informática básica</label>
                    </div>
                </div>
            </div>
            <div class="col-12" id="resumo_carga"></div>
        </div>
    </div>
</div>

<div class="secoes-recolhiveis">
    <?= $secao('pacotes', 'Pacotes', 'pacotes e sub-pacotes do curso modular',
        '<div id="lista_pacotes"></div>' . $botao('pacotes', 'Adicionar pacote')
        . '<p class="ajuda">O pacote entra inteiro ou por sub-pacotes (um jeito só para cada pacote). Cada pacote ou sub-pacote precisa de ao menos uma disciplina.</p>', true) ?>
    <?= $secao('disciplinas', 'Disciplinas', 'ordem, média e frequência mínimas',
        '<div id="lista_disciplinas"></div>' . $botao('disciplinas', 'Adicionar disciplina')
        . '<p class="ajuda">A ordem da lista é a prioridade das disciplinas. Média de 0 a 10 e frequência de 0 a 100%. A carga horária é a soma da duração das aulas de cada disciplina.</p>', true) ?>
    <?= $secao('condicoes', 'Condições de parcelamento', 'desconto de pontualidade por condição',
        '<div id="lista_condicoes"></div>' . $botao('condicoes', 'Adicionar condição')
        . '<p class="ajuda">Desconto dado a quem paga em dia em cada tipo de condição. Marque no máximo uma como padrão.</p>') ?>
    <?= $secao('empresas', 'Empresas', 'empresas que oferecem o curso',
        '<div id="lista_empresas" class="row"></div>'
        . '<p class="ajuda">Só aparecem as empresas liberadas para você (Colaboradores &gt; Liberação de filial); as outras que o curso já tinha continuam como estão.</p>') ?>
    <?= $secao('obs', 'Observação', 'anotações sobre o curso',
        '<div class="form-group"><label for="obs" class="sr-only">Observação</label><textarea id="obs" class="form-control" rows="4" maxlength="65000" ' . $bloqueio . '></textarea></div>') ?>
</div>
