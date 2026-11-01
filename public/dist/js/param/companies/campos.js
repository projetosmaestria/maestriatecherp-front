import { api_get } from "../../helpers/api/get.js"
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js"

// Dicionário com as descrições técnicas dos impactos de cada campo parametrizável no sistema
const descricoesCampos = {
    'bloco_produtos': {
        nome: 'Bloco de Produtos',
        marcado: 'Habilita a inclusão e listagem de produtos nos pedidos e orçamentos.',
        desmarcado: 'Desabilita a inclusão e listagem de produtos nos pedidos e orçamentos.'
    },
    'bloco_servicos': {
        nome: 'Bloco de serviços',
        marcado: 'Habilita a inclusão e listagem de serviços nos pedidos e orçamentos.',
        desmarcado: 'Desabilita a inclusão e listagem de serviços nos pedidos e orçamentos.'
    },
    'centro_custo': {
        nome: 'Centro de custo',
        marcado: 'Exibe o campo de seleção de Centro de Custo nas vendas.',
        desmarcado: 'Oculta o campo de seleção de Centro de Custo nas vendas.'
    },
    'complemento': {
        nome: 'Dados Complementares',
        marcado: 'Exibe o campo de dados complementares nos pedidos.',
        desmarcado: 'Oculta o campo de dados complementares nos pedidos.'
    },
    'intermediador_marketplace': {
        nome: 'Marketplace Intermediador',
        marcado: 'Exibe o campo para intermediador de marketplace.',
        desmarcado: 'Oculta o campo para intermediador de marketplace.'
    },
    'intermediador_pagamento': {
        nome: 'Intermediador de pagamentos',
        marcado: 'Exibe o campo para intermediador de pagamentos.',
        desmarcado: 'Oculta o campo para intermediador de pagamentos.'
    },
    'serie': {
        nome: 'Séries',
        marcado: 'Permite selecionar a série de faturamento na venda.',
        desmarcado: 'Oculta a seleção de série de faturamento na venda.'
    },
    'tipo_pedido': {
        nome: 'Tipo de pedido',
        marcado: 'Exibe o campo para seleção do tipo de pedido.',
        desmarcado: 'Oculta o campo para seleção do tipo de pedido.'
    },
    'solicitar_separacao': {
        nome: 'Solicitar Liberação de Separação',
        marcado: 'Exige que a separação de produtos seja solicitada e depois liberada.',
        desmarcado: 'Permite a separação direta dos produtos sem necessidade de liberação prévia.'
    }
};

// Funcao universal para resolver a URL de empresas considerando dominios com ou sem subpasta
function getCompaniesRedirectUrl() {
    const path = window.location.pathname;
    const marker = '/param/companies';
    const idx = path.indexOf(marker);

    if (idx !== -1) {
        // Extrai o prefixo da URL atual (ex: "/rjtubos" se em subpasta, ou "" se na raiz)
        const prefix = path.substring(0, idx);
        return window.location.origin + prefix + '/param/companies';
    }
    if (typeof BASE_URL !== 'undefined' && BASE_URL) {
        return BASE_URL.replace(/\/+$/, '') + '/param/companies';
    }
    if (typeof base_url !== 'undefined' && base_url) {
        return base_url.replace(/\/+$/, '') + '/param/companies';
    }
    return '/param/companies';
}

$(function () {
    let camposOriginais = [];

    // Garante que o botao Voltar aponte para a URL correta com ou sem subpasta
    const redirectUrl = getCompaniesRedirectUrl();
    $('#btnVoltarCampos').attr('href', redirectUrl);

    // Busca as parametrizações de campos da empresa selecionada
    api_get('/empresa/'+$('#id_empresa').val(), {ativo:'S'}).then(result=>{
        $('#titulo_empresa').html("<h2>"+result.razao_social+"</h2>")
        
        let modulo = null
        let div = $('<div>')
        let div_row = $('<div class="row">')
        camposOriginais = result.parametro_campos;

        for(let i = 0; i < result.parametro_campos.length; i++){
            let r = result.parametro_campos[i]

            if(modulo != r.modulo){
                if(modulo){
                    div.append(div_row)
                    div_row = $('<div class="row">')
                }

                modulo = r.modulo
                switch(r.modulo){
                    case 'sales': div.append('<h4>Pedidos</h4>'); break
                }
            }

            let html = '<div class="col-sm-4">'
            +   '<div class="form-check my-2">'
            +       '<label class="form-check-label">'
            +            '<input type="checkbox" class="form-check-input campo-checkbox" data-campo-nome="' + r.campo + '" value="' + r.id + '" ' + (r.ativo=='S'?'checked':'') + '>' + r.descricao
            +        '</label>'
            +   '</div>'
            +'</div>'

            div_row.append(html)
        }
        div.append(div_row)
        $('#campos').html(div)
        
        // Trata o evento de clique do botão salvar
        $('#btnSalvarCampos').click(async () => {
            const promessas = [];
            const alteracoes = [];
            const novosCampos = [];

            $('.campo-checkbox').each(function() {
                const id = $(this).val();
                const campoNome = $(this).data('campo-nome');
                const isChecked = $(this).is(':checked');
                const original = camposOriginais.find(c => String(c.id) === String(id));
                const ativoOriginal = original ? original.ativo : 'N';
                const ativoNovo = isChecked ? 'S' : 'N';

                novosCampos.push({ ...original, ativo: ativoNovo });

                if (ativoOriginal !== ativoNovo) {
                    const desc = descricoesCampos[campoNome] || { nome: campoNome, marcado: 'Habilitado.', desmarcado: 'Desabilitado.' };
                    const explicacao = ativoNovo === 'S' ? desc.marcado : desc.desmarcado;
                    alteracoes.push(`<li><b>${desc.nome}</b>: ${explicacao}</li>`);

                    promessas.push(api_requisicao('PUT', '/campos/', { id, ativo: ativoNovo }));
                }
            });

            if (promessas.length === 0) {
                Swal.fire({
                    title: 'Nenhuma alteração',
                    text: 'Nenhum campo foi modificado.',
                    icon: 'info'
                });
                return;
            }

            try {
                // Envia as atualizações ao banco de dados
                // A API devolve o motivo (403 com o caminho da permissão 315.03)
                const falha = (await Promise.all(promessas)).find((r) => !r.ok);
                if (falha) {
                    avisarErroApi(falha, 'Não foi possível gravar os campos');
                    return;
                }
                camposOriginais = novosCampos;

                let htmlTexto = '<div style="text-align: left;"><p>As seguintes alterações foram salvas com sucesso:</p><ul>';
                htmlTexto += alteracoes.join('');
                htmlTexto += '</ul></div>';

                Swal.fire({
                    title: 'Configurações Salvas!',
                    html: htmlTexto,
                    icon: 'success'
                }).then(() => {
                    window.location.href = getCompaniesRedirectUrl();
                });
            } catch (err) {
                console.error(err);
                Swal.fire({
                    title: 'Erro ao Salvar',
                    text: 'Não foi possível registrar as alterações.',
                    icon: 'error'
                });
            }
        });
    })
});