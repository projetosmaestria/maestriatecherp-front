import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";

// Dicionário com as descrições técnicas dos impactos de cada campo parametrizável no sistema Sax Web
const descricoesCampos = {
    'bloco_produtos': {
        nome: 'Bloco de Produtos',
        marcado: 'Habilita a inclusão e listagem de produtos nos pedidos e orçamentos.',
        desmarcado: 'Desabilita a inclusão e listagem de produtos nos pedidos e orçamentos.'
    },
    'bloco_servicos': {
        nome: 'Bloco de Serviços',
        marcado: 'Habilita a inclusão e listagem de serviços nos pedidos e orçamentos.',
        desmarcado: 'Desabilita a inclusão e listagem de serviços nos pedidos e orçamentos.'
    },
    'centro_custo': {
        nome: 'Centro de Custo',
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
        nome: 'Intermediador de Pagamentos',
        marcado: 'Exibe o campo para intermediador de pagamentos.',
        desmarcado: 'Oculta o campo para intermediador de pagamentos.'
    },
    'serie': {
        nome: 'Séries de Faturamento',
        marcado: 'Permite selecionar a série de faturamento na venda.',
        desmarcado: 'Oculta a seleção de série de faturamento na venda.'
    },
    'tipo_pedido': {
        nome: 'Tipo de Pedido',
        marcado: 'Exibe o campo para seleção do tipo de pedido.',
        desmarcado: 'Oculta o campo para seleção do tipo de pedido.'
    },
    'solicitar_separacao': {
        nome: 'Solicitar Liberação de Separação',
        marcado: 'Exige que a separação de produtos seja solicitada e depois liberada.',
        desmarcado: 'Permite a separação direta dos produtos sem necessidade de liberação prévia.'
    }
};

let camposOriginais = [];

$(document).ready(function () {
    const empresaId = $("#id_empresa").val();

    carregarDadosEmpresa(empresaId);
    carregarParametrosEmpresa(empresaId);

    $("#btnSalvarParametros").on("click", function () {
        salvarParametrosCompletos(empresaId);
    });
});

function carregarDadosEmpresa(id) {
    if (!id) return;

    api_get(`/empresa/${id}`, { ativo: 'S' })
        .then((response) => {
            const emp = response && response.data ? response.data : (response || {});
            const razao = emp.razao_social || emp.nome_fantasia || "Empresa";
            const cnpj = emp.cnpj || "-";
            const html = `
                <div class="d-flex align-items-center">
                    <span class="badge badge-primary mr-2" style="font-size: 0.95rem;">Empresa #${id}</span>
                    <strong class="text-dark" style="font-size: 1.05rem;">${razao}</strong>
                    <span class="text-muted ml-2">| CNPJ: ${cnpj}</span>
                </div>
            `;
            $("#empresa_header_info").html(html);

            camposOriginais = emp.parametro_campos || [];
            renderizarCamposSaxWeb(camposOriginais);
        })
        .catch((error) => {
            console.error("Erro ao carregar dados da empresa:", error);
            $("#empresa_header_info").html(`<span class="text-muted">Empresa #${id}</span>`);
            $("#container_campos_saxweb").html('<div class="alert alert-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Não foi possível carregar os campos da empresa.</div>');
        });
}

function renderizarCamposSaxWeb(campos) {
    const container = $("#container_campos_saxweb");
    container.empty();

    if (!campos || campos.length === 0) {
        container.html('<div class="alert alert-info"><i class="fas fa-info-circle mr-1"></i> Nenhum campo de formulário configurável encontrado para esta empresa.</div>');
        return;
    }

    const row = $('<div class="row"></div>');

    campos.forEach((campoItem) => {
        const info = descricoesCampos[campoItem.campo] || {
            nome: campoItem.descricao || campoItem.campo,
            marcado: 'Habilitado no sistema.',
            desmarcado: 'Desabilitado no sistema.'
        };

        const isChecked = campoItem.ativo === 'S';
        const checkboxId = `campo_saxweb_${campoItem.id}`;

        const colHtml = `
            <div class="col-lg-6 col-12 mb-3">
                <div class="card border h-100 shadow-none mb-0 bg-white">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <h6 class="font-weight-bold text-dark mb-0">${info.nome}</h6>
                                <small class="text-muted font-italic">${campoItem.campo}</small>
                            </div>
                            <div class="custom-control custom-switch custom-switch-lg ml-2">
                                <input type="checkbox" class="custom-control-input campo-saxweb-switch" 
                                       id="${checkboxId}" 
                                       value="${campoItem.id}" 
                                       data-campo-nome="${campoItem.campo}" 
                                       ${isChecked ? 'checked' : ''}>
                                <label class="custom-control-label" for="${checkboxId}"></label>
                            </div>
                        </div>
                        <p class="text-muted small mb-0 desc-campo-texto" id="desc_${checkboxId}">
                            ${isChecked ? info.marcado : info.desmarcado}
                        </p>
                    </div>
                </div>
            </div>
        `;
        row.append(colHtml);
    });

    container.append(row);

    // Evento dinâmico de troca para atualizar o texto explicativo
    container.find('.campo-saxweb-switch').on('change', function () {
        const id = $(this).attr('id');
        const campoNome = $(this).data('campo-nome');
        const isChecked = $(this).is(':checked');
        const info = descricoesCampos[campoNome];
        if (info) {
            $(`#desc_${id}`).text(isChecked ? info.marcado : info.desmarcado);
        }
    });
}

function carregarParametrosEmpresa(id) {
    if (!id) return;

    api_get(`/empresa_parametros/${id}`, {})
        .then((response) => {
            const params = response && response.data ? response.data : (response || {});

            const separacaoCegas = params.separacao_cegas === 'S';
            const permitirPendente = params.permitir_encerrar_pendente === 'S';
            const habilitarCaixa = params.habilitar_separacao_caixa !== 'N';
            const nomenclatura = params.nomenclatura_caixa || 'Caixa';

            $("#separacao_cegas").prop("checked", separacaoCegas);
            $("#permitir_encerrar_pendente").prop("checked", permitirPendente);
            $("#habilitar_separacao_caixa").prop("checked", habilitarCaixa);
            $("#nomenclatura_caixa").val(nomenclatura);
        })
        .catch((error) => {
            console.error("Erro ao carregar parâmetros do aplicativo:", error);
            toastr.error("Não foi possível carregar os parâmetros do aplicativo.");
        });
}

// Função para resolver a URL de listagem de empresas considerando domínios com ou sem subpasta
function getCompaniesRedirectUrl() {
    const path = window.location.pathname;
    const marker = '/param/companies';
    const idx = path.indexOf(marker);

    if (idx !== -1) {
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

async function salvarParametrosCompletos(empresaId) {
    const btn = $("#btnSalvarParametros");
    const textoOriginal = btn.html();
    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Salvando...');

    try {
        // 1. Salvar Parâmetros do Aplicativo
        const dadosApp = {
            empresa_id: empresaId,
            separacao_cegas: $("#separacao_cegas").is(":checked") ? 'S' : 'N',
            permitir_encerrar_pendente: $("#permitir_encerrar_pendente").is(":checked") ? 'S' : 'N',
            habilitar_separacao_caixa: $("#habilitar_separacao_caixa").is(":checked") ? 'S' : 'N',
            nomenclatura_caixa: $("#nomenclatura_caixa").val().trim() || 'Caixa'
        };

        const salvarAppPromise = api_post('/empresa_parametros', JSON.stringify(dadosApp));

        // 2. Salvar Parâmetros de Campos Sax Web que foram alterados
        const promessasCampos = [];
        const novosCampos = [];

        $('.campo-saxweb-switch').each(function () {
            const campoId = $(this).val();
            const isChecked = $(this).is(':checked');
            const ativoNovo = isChecked ? 'S' : 'N';
            const original = camposOriginais.find(c => String(c.id) === String(campoId));
            const ativoOriginal = original ? original.ativo : 'N';

            if (original) {
                novosCampos.push({ ...original, ativo: ativoNovo });
            }

            if (ativoOriginal !== ativoNovo) {
                promessasCampos.push(
                    api_put('/campos/', '', JSON.stringify({ id: campoId, ativo: ativoNovo }))
                );
            }
        });

        await Promise.all([salvarAppPromise, ...promessasCampos]);
        camposOriginais = novosCampos;

        btn.prop("disabled", false).html(textoOriginal);

        Swal.fire({
            title: 'Salvo com sucesso!',
            text: 'Todos os parâmetros da empresa foram salvos com sucesso.',
            icon: 'success',
            confirmButtonText: 'OK'
        }).then(() => {
            window.location.href = getCompaniesRedirectUrl();
        });
    } catch (error) {
        btn.prop("disabled", false).html(textoOriginal);
        console.error("Erro ao salvar parâmetros da empresa:", error);
        Swal.fire({
            title: 'Erro ao Salvar',
            text: error.message || 'Erro ao salvar parâmetros da empresa.',
            icon: 'error'
        });
    }
}
