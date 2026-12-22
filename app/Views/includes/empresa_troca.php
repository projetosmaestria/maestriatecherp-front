<?php
/**
 * Empresa conectada no cabeçalho (templates/admin_template.php e modulos/novo.php). Quem pode trocar de empresa sem
 * voltar ao login (troca_empresa_pode(), Empresa_troca_helper.php) vê um seletor com busca; os demais, só o nome.
 * Comportamento em dist/js/helpers/empresa_troca.js, que também cobre as abas que ficaram na empresa anterior.
 */
$empresaSessao = session()->get('empresa') ?? [];
$empresaNome = trim((string) ($empresaSessao['nome'] ?? '')) ?: empresa_formatar_cnpj((string) ($empresaSessao['cnpj'] ?? ''));
if ($empresaNome === '') {
    return;
}
$podeTrocar = troca_empresa_pode();
$versaoTroca = static fn (string $arquivo): string => base_url($arquivo) . '?' . @filemtime(FCPATH . $arquivo);
?>
<link rel="stylesheet" href="<?= $versaoTroca('dist/css/empresa_troca.css') ?>">
<div class="empresa-troca" id="empresa_troca">
    <?php if ($podeTrocar) : ?>
        <button type="button" class="empresa-troca-botao" aria-haspopup="listbox" aria-expanded="false" aria-controls="empresa_troca_painel"
                title="<?= esc($empresaNome, 'attr') ?> (clique para trocar de empresa)" aria-label="Empresa: <?= esc($empresaNome, 'attr') ?>. Trocar de empresa">
            <i class="fas fa-building" aria-hidden="true"></i>
            <span class="empresa-troca-nome"><?= esc($empresaNome) ?></span>
            <i class="fas fa-chevron-down empresa-troca-seta" aria-hidden="true"></i>
        </button>
        <div class="empresa-troca-painel" id="empresa_troca_painel" hidden>
            <div class="empresa-troca-busca">
                <i class="fas fa-search" aria-hidden="true"></i>
                <input type="text" id="empresa_troca_busca" placeholder="Nome ou CNPJ da empresa" autocomplete="off" spellcheck="false"
                       role="combobox" aria-label="Buscar empresa" aria-autocomplete="list" aria-expanded="true" aria-controls="empresa_troca_lista">
            </div>
            <ul class="empresa-troca-lista" id="empresa_troca_lista" role="listbox" aria-label="Empresas"></ul>
            <p class="empresa-troca-aviso" id="empresa_troca_aviso" role="status"></p>
        </div>
    <?php else : ?>
        <span class="empresa-troca-fixa" title="Empresa conectada: <?= esc($empresaNome, 'attr') ?>">
            <i class="fas fa-building" aria-hidden="true"></i>
            <span class="empresa-troca-nome"><?= esc($empresaNome) ?></span>
        </span>
    <?php endif ?>
</div>
<script>
    window.SAX_EMPRESA = <?= json_encode([
        'cnpj' => (string) ($empresaSessao['cnpj'] ?? ''),
        'nome' => $empresaNome,
        'em' => (int) ($empresaSessao['entrou_em'] ?? 0),
        'base' => rtrim(base_url(), '/'),
    ], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
    // Antes dos avisos de 'alterações não salvas' das telas: na troca, a pergunta já foi feita (empresa_troca.js)
    window.addEventListener('beforeunload', function (e) { if (window.SAX_EMPRESA.saindo) e.stopImmediatePropagation(); });
</script>
<script src="<?= $versaoTroca('dist/js/helpers/empresa_troca.js') ?>" defer></script>
