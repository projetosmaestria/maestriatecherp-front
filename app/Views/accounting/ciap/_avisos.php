<?php
// Atributos data-aviso-* da .tela: o item do menu aparece sempre e, sem a permissão, o clique mostra o caminho
foreach (['alterar' => '398.03', 'creditar' => '398.03', 'gerar' => '399.05', 'gerar-todos' => '399.06', 'baixa' => '399.02', 'desfazer-baixa' => '399.04',
    'duplicar' => '399.02', 'parcela' => '399.03', 'excluir-parcela' => '399.04', 'indice' => '399.03'] as $acao => $codigo) {
    echo bloqueio_permissao($codigo, 'data-aviso-' . $acao), ' ';
}
