import { api_get } from "../../../helpers/api/get.js";

async function render_permissoes(permissoesAtuais) {
    const codigosAtuais = (permissoesAtuais || []).map(item => item.operacoes);
    const $tbody = $('#tabela-permissoes tbody');
    $tbody.empty();

    const funcoes = await api_get('/permissoes_funcoes/', { limit: 5000, offset: 0 });

    funcoes.data.forEach(item => {
        const checked = codigosAtuais.includes(item.item_idx) ? 'checked' : '';
        $tbody.append(
            '<tr>' +
                '<td>' + item.modulo.nome + '</td>' +
                '<td>' + item.item_nome + '</td>' +
                '<td>' + item.item + '</td>' +
                '<td class="text-center">' +
                    '<input type="checkbox" class="chk_opcoes" value="' + item.item_idx + '" ' + checked + '>' +
                '</td>' +
            '</tr>'
        );
    });
}

export { render_permissoes };
