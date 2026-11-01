# Backup do menu lateral (01/11/2026)

Cópia do visual do menu lateral antes do novo estilo inspirado na tela inicial de módulos.

- `admin_sidebar.php` e `admin_template.php`: como estavam no commit `fbdaa984`.
- CSS da época: `public/dist/css/backup_menu_20261101/` (`styles.css` e `telas.css`, que não foram alterados).

## Como voltar ao visual anterior

1. Em `app/Views/templates/admin_template.php`, remova a linha que carrega `dist/css/menu_lateral.css`
   (logo abaixo da linha do `telas.css`). Só isso já devolve o visual anterior.
2. Opcional: o topo do menu ganhou um `<span class="brand-modulo" style="display:none">` com o nome do módulo,
   que fica oculto sem o `menu_lateral.css`; e o primeiro item do menu passou de "Módulos" para "Todos os módulos".
   Os dois podem ficar. Para voltar ao texto antigo, troque o `<p>` do primeiro item em `admin_sidebar.php`
   (não copie o arquivo inteiro do backup por cima: o menu recebe telas novas com frequência).

Nada disso altera a busca de telas da tela inicial (`App\Libraries\MapaTelas`), que ignora o link de `modulos`.
