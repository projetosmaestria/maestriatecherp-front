import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { criarEditorParametros } from "../../helpers/parametros_catalogo.js";
import { passosConectar, servidorProprio } from "../../helpers/assistente_ia.js";
import { iniciarWhatsapp, preencherWhatsapp, dadosWhatsapp } from "./whatsapp.js";
import { iniciarSysnf } from "./sysnf.js";
import { iniciarGnre } from "./gnre.js";

// Dicionário com as descrições técnicas dos impactos de cada campo parametrizável no sistema Maestria ERP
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
// Aba Regras das telas: parâmetros por empresa do desktop (catálogo em GET /parametros_sistema/empresa/:filial)
const regras = criarEditorParametros({
    container: "#regras_assuntos", nivel: "empresa", busca: "#busca_regra", vazio: "#regras_busca_vazia",
    complementos: { permitir_assistente_ia: comoConectarAssistente },
});
// Endereço dos assistentes de IA (da API): texto, null = desligados neste servidor, undefined = API sem o campo
let enderecoAssistente;
// Empresa com servidor próprio: por que o servidor dela ainda não atende
let falhaAssistente = null;

/** Abaixo de "Permitir assistentes de IA" ligado: o endereço e os passos, ou por que ainda não dá para conectar. */
function comoConectarAssistente(valor, gravado) {
    if (valor !== "S" || enderecoAssistente === undefined) return "";
    const aviso = (texto) => `<div class="alert alert-warning mt-2 mb-1">${texto}</div>`;
    if (falhaAssistente) return aviso(falhaAssistente);
    if (!enderecoAssistente) return aviso("Os assistentes de IA ainda não foram ligados neste servidor, por isso não há endereço para conectar. Fale com o suporte da MaestriaTech.");
    return `<div class="border rounded p-3 mt-2 mb-1">
        <div class="font-weight-bold mb-2"><i class="fas fa-plug mr-1 text-muted"></i>Como conectar o Claude ou o ChatGPT</div>
        ${gravado === "S" ? "" : '<p class="mb-2"><i class="fas fa-exclamation-circle text-warning mr-1"></i>Salve os parâmetros antes de conectar.</p>'}
        ${passosConectar(enderecoAssistente)}
    </div>`;
}

const ASSUNTOS_ATALHO = { pedagogico: "Pedagógico", sped_fiscal: "Contábil: SPED Fiscal", contabil_encerramento: "Contábil: encerramento" };

async function carregarRegras(id) {
    const r = await api_requisicao("GET", `/parametros_sistema/empresa/${id}`);
    if (!r.ok || !r.dados) {
        $("#regras_assuntos").html('<div class="alert alert-danger">Não foi possível carregar os parâmetros da empresa.</div>');
        return;
    }
    enderecoAssistente = r.dados.assistente_endereco;
    if ($("#regras_assuntos").data("servidor-proprio") === "S" && r.dados.valores.permitir_assistente_ia !== undefined) {
        const proprio = await servidorProprio();
        enderecoAssistente = proprio ? proprio.endereco : null;
        falhaAssistente = proprio && proprio.falha;
    }
    regras.carregar(r.dados.assuntos, r.dados.valores);
    // Atalho de um módulo (?assunto=pedagogico): a busca já vem no assunto; apagar o texto mostra todos
    const assunto = ASSUNTOS_ATALHO[new URLSearchParams(location.search).get("assunto")];
    if (assunto) $("#busca_regra").val(assunto).trigger("input");
    const login = r.dados.filial_login;
    $("#regras_empresa_login").html(String(login) === String(r.dados.filial)
        ? '<i class="fas fa-check-circle text-success mr-1"></i>É a empresa que vale para o Maestria ERP neste login.'
        : login ? `No Maestria ERP, neste login, valem os parâmetros da empresa ${login}.` : "");
    if (assunto) $("#regras_empresa_login").append(` <a href="${window.base_url}/param/companies">Ver outra empresa</a>`);
}

/** Grava as regras alteradas; sem a permissão mostra o aviso padrão. Devolve false se não gravou, ou o que gravou. */
async function gravarRegras(id) {
    const corpo = regras.mudancas();
    if (!Object.keys(corpo).length) return {};
    const aviso = avisoPermissao("empresa");
    if (aviso) {
        await Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return false;
    }
    const r = await api_requisicao("PUT", `/parametros_sistema/empresa/${id}`, corpo);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível gravar as regras da empresa");
        return false;
    }
    return corpo;
}
let listaStatusGlobal = [];

/*
 * Listas de status da aba Parâmetros Aplicativo: separação no aplicativo de celular e conferência no SAX Separação.
 * Cada uma tem o seu card (ids com o sufixo) e vai para a API no campo de mesmo nome (POST /empresa_parametros).
 */
const LISTAS_STATUS = {
    status_separacao: { sufixo: "separacao", botao: "#btnAdicionarStatusSeparacao", itens: [] },
    status_conferencia: { sufixo: "conferencia", botao: "#btnAdicionarStatusConferencia", itens: [] },
};
const seletorAdicionar = (lista) => `#select_adicionar_status_${lista.sufixo}`;
const codigoStatus = (s) => parseInt(s.codigo || s.id || s.status_id, 10);

$(document).ready(function () {
    const empresaId = $("#id_empresa").val();
    iniciarWhatsapp(empresaId);
    iniciarSysnf(empresaId);
    iniciarGnre(empresaId);
    carregarRegras(empresaId);

    carregarStatusSistema().then(() => {
        carregarParametrosEmpresa(empresaId);
    });
    carregarDadosEmpresa(empresaId);

    // Botões "Adicionar" das listas de status (separação e conferência)
    Object.values(LISTAS_STATUS).forEach((lista) => {
        $(lista.botao).on("click", () => adicionarStatusAoGrid(lista));
    });

    $("#btnSalvarParametros").on("click", function () {
        salvarParametrosCompletos(empresaId);
    });

    // Eventos da Busca de Parâmetros do Aplicativo
    $("#input_busca_parametros_app").on("input keyup", function () {
        filtrarParametrosAplicativo($(this).val());
    });

    $("#btn_limpar_busca_app, #btn_reset_busca_app").on("click", function () {
        $("#input_busca_parametros_app").val("").trigger("input").focus();
    });

    // Ao alternar para a aba de parâmetros do aplicativo, garante que o select2 redimensione
    $('a[data-toggle="pill"]').on('shown.bs.tab', function (e) {
        if ($(e.target).attr('href') === '#tab-aplicativo') {
            inicializarSelect2Status("#status_iniciar_separacao");
            inicializarSelect2Status("#status_finalizar_separacao");
            Object.values(LISTAS_STATUS).forEach((lista) => inicializarSelect2Status(seletorAdicionar(lista)));
        }
    });

    // Atalhos do "Mais ações" da listagem abrem direto uma aba (#tab-aplicativo, #tab-integracoes)
    if (/^#tab-[a-z]+$/.test(location.hash) && $(location.hash + "-tab").length) $(location.hash + "-tab").tab("show");
});

function carregarDadosEmpresa(id) {
    if (!id) return;

    api_get(`/empresa/${id}`, { ativo: 'S' })
        .then((response) => {
            const emp = response && response.data ? response.data : (response || {});
            const razao = emp.razao_social || emp.nome_fantasia || "Empresa";
            const cnpj = emp.cnpj || "-";
            // Subtítulo do cabeçalho do padrão: empresa, razão social e CNPJ em uma linha de texto
            $("#empresa_header_info").text(`Empresa #${id} · ${razao} · CNPJ ${cnpj}`);

            camposOriginais = emp.parametro_campos || [];
            renderizarCamposSaxWeb(camposOriginais);
        })
        .catch((error) => {
            console.error("Erro ao carregar dados da empresa:", error);
            $("#empresa_header_info").text(`Empresa #${id}`);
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

function bgrToHex(decimalColor) {
    if (decimalColor === null || decimalColor === undefined || decimalColor === '' || isNaN(decimalColor)) {
        return '#6c757d';
    }
    let num = parseInt(decimalColor);
    let b = (num >> 16) & 0xFF;
    let g = (num >> 8) & 0xFF;
    let r = num & 0xFF;
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function formatStatusOptionSelect2(state) {
    if (!state.id) {
        return state.text;
    }
    let color = '';
    if (state.element) {
        color = $(state.element).attr('data-color') || $(state.element).data('color');
    }
    if (!color) {
        const item = listaStatusGlobal.find(s => String(s.codigo || s.id) === String(state.id));
        if (item) {
            color = bgrToHex(item.cor);
        }
    }
    if (!color) {
        color = '#6c757d';
    }
    return $(
        '<span style="display:inline-flex;align-items:center;vertical-align:middle;">' +
        '<span style="display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;background-color:' + color + ';border:1px solid rgba(0,0,0,0.25);flex-shrink:0;box-shadow:0 1px 2px rgba(0,0,0,0.2);"></span>' +
        '<span>' + state.text + '</span>' +
        '</span>'
    );
}

function inicializarSelect2Status(selector) {
    if ($.fn.select2) {
        if ($(selector).hasClass("select2-hidden-accessible")) {
            $(selector).select2('destroy');
        }
        $(selector).select2({
            theme: 'bootstrap4',
            width: '100%',
            templateResult: formatStatusOptionSelect2,
            templateSelection: formatStatusOptionSelect2,
            escapeMarkup: function (m) { return m; },
            language: {
                noResults: function () { return "Nenhum status encontrado"; }
            }
        });
    }
}

function carregarStatusSistema() {
    return api_get('/status', {})
        .then((response) => {
            let lista = [];
            if (response && Array.isArray(response.data)) {
                lista = response.data;
            } else if (Array.isArray(response)) {
                lista = response;
            }
            listaStatusGlobal = lista;
            popularSelectsStatus(lista);
        })
        .catch((error) => {
            console.error("Erro ao carregar lista de status:", error);
            toastr.error("Não foi possível carregar os status cadastrados.");
        });
}

function popularSelectsStatus(statusList) {
    const selIniciar = $("#status_iniciar_separacao");
    const selFinalizar = $("#status_finalizar_separacao");
    const selAdicionar = $(Object.values(LISTAS_STATUS).map(seletorAdicionar).join(", "));

    selIniciar.find('option:not(:first)').remove();
    selFinalizar.find('option:not(:first)').remove();
    selAdicionar.each(function () { $(this).find('option:not(:first)').remove(); });

    statusList.forEach((st) => {
        const cod = st.codigo || st.id;
        const desc = st.descricao || `Status ${cod}`;
        const hexColor = bgrToHex(st.cor);
        const optionHtml = `<option value="${cod}" data-color="${hexColor}">${cod} - ${desc}</option>`;

        selIniciar.append(optionHtml);
        selFinalizar.append(optionHtml);
        selAdicionar.append(optionHtml);
    });

    inicializarSelect2Status("#status_iniciar_separacao");
    // Sem status ao iniciar a separação: avisa que o pedido não muda de status (a trava do separador vale assim mesmo)
    $("#status_iniciar_separacao").off("change.aviso").on("change.aviso", function () { $("#aviso_status_iniciar").toggleClass("d-none", !!$(this).val()); });
    inicializarSelect2Status("#status_finalizar_separacao");
    Object.values(LISTAS_STATUS).forEach((lista) => inicializarSelect2Status(seletorAdicionar(lista)));
}

function renderizarGridStatus(lista) {
    const tbody = $(`#tbody_status_${lista.sufixo}`);
    tbody.empty();

    const total = lista.itens.length;
    $(`#badge_total_status_${lista.sufixo}`).text(`${total} configurado${total === 1 ? '' : 's'}`);

    if (total === 0) {
        tbody.html(`
            <tr>
                <td colspan="3" class="text-center text-muted py-3">
                    <i class="fas fa-info-circle mr-1"></i> Nenhum status restritivo configurado. Todos os pedidos liberados serão exibidos.
                </td>
            </tr>
        `);
        return;
    }

    lista.itens.forEach((st, index) => {
        const cod = st.codigo || st.id || st.status_id;
        const stObj = listaStatusGlobal.find(item => String(item.codigo || item.id) === String(cod));
        const desc = st.descricao || stObj?.descricao || `Status ${cod}`;
        const cor = st.cor !== undefined && st.cor !== null ? st.cor : (stObj?.cor || 0);
        const hexColor = bgrToHex(cor);

        const tr = `
            <tr>
                <td class="text-center font-weight-bold">${cod}</td>
                <td>
                    <div class="d-flex align-items-center">
                        <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background-color:${hexColor};border:1px solid rgba(0,0,0,0.25);margin-right:8px;box-shadow:0 1px 2px rgba(0,0,0,0.15);flex-shrink:0;"></span>
                        <span class="font-weight-bold text-dark">${desc}</span>
                    </div>
                </td>
                <td class="text-center">
                    <button type="button" class="btn btn-sm btn-outline-danger btn-remover-status" data-index="${index}" title="Remover">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });

    tbody.find('.btn-remover-status').on('click', function () {
        const idx = $(this).data('index');
        lista.itens.splice(idx, 1);
        renderizarGridStatus(lista);
    });
}

function adicionarStatusAoGrid(lista) {
    const select = $(seletorAdicionar(lista));
    const statusId = select.val();
    if (!statusId) {
        toastr.warning("Selecione um status para adicionar ao grid.");
        return;
    }

    const jaExiste = lista.itens.some(s => String(codigoStatus(s)) === String(statusId));
    if (jaExiste) {
        toastr.info("Este status já está adicionado ao grid.");
        return;
    }

    const stObj = listaStatusGlobal.find(s => String(s.codigo || s.id) === String(statusId));
    lista.itens.push({
        codigo: parseInt(statusId, 10),
        id: parseInt(statusId, 10),
        status_id: parseInt(statusId, 10),
        descricao: stObj ? stObj.descricao : `Status ${statusId}`,
        cor: stObj ? stObj.cor : 0
    });

    select.val("").trigger('change');
    renderizarGridStatus(lista);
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
            $("#foto_obrigatoria_faturamento_entrada").prop("checked", params.foto_obrigatoria_faturamento_entrada === 'S');
            // Conferência no SAX Separação (Windows): aceitar código digitado (padrão Sim) e às cegas (padrão Não)
            $("#conferencia_aceita_digitacao").prop("checked", params.conferencia_aceita_digitacao !== 'N');
            $("#conferencia_cega").prop("checked", params.conferencia_cega === 'S');

            if (params.status_iniciar_separacao !== undefined && params.status_iniciar_separacao !== null) {
                $("#status_iniciar_separacao").val(params.status_iniciar_separacao).trigger('change');
            } else {
                $("#status_iniciar_separacao").val("").trigger('change');
            }

            if (params.status_finalizar_separacao !== undefined && params.status_finalizar_separacao !== null) {
                $("#status_finalizar_separacao").val(params.status_finalizar_separacao).trigger('change');
            } else {
                $("#status_finalizar_separacao").val("").trigger('change');
            }

            preencherWhatsapp(params);

            Object.entries(LISTAS_STATUS).forEach(([campo, lista]) => {
                lista.itens = Array.isArray(params[campo]) ? [...params[campo]] : [];
                renderizarGridStatus(lista);
            });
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
        // 0. Regras das telas (parâmetros do desktop por empresa): sem permissão ou com erro, não grava o resto
        const regrasGravadas = await gravarRegras(empresaId);
        if (!regrasGravadas) {
            btn.prop("disabled", false).html(textoOriginal);
            return;
        }

        // 1. Salvar Parâmetros do Aplicativo
        const dadosApp = {
            empresa_id: empresaId,
            separacao_cegas: $("#separacao_cegas").is(":checked") ? 'S' : 'N',
            conferencia_aceita_digitacao: $("#conferencia_aceita_digitacao").is(":checked") ? 'S' : 'N',
            conferencia_cega: $("#conferencia_cega").is(":checked") ? 'S' : 'N',
            permitir_encerrar_pendente: $("#permitir_encerrar_pendente").is(":checked") ? 'S' : 'N',
            habilitar_separacao_caixa: $("#habilitar_separacao_caixa").is(":checked") ? 'S' : 'N',
            nomenclatura_caixa: $("#nomenclatura_caixa").val().trim() || 'Caixa',
            status_iniciar_separacao: $("#status_iniciar_separacao").val() || null,
            status_finalizar_separacao: $("#status_finalizar_separacao").val() || null,
            ...Object.fromEntries(Object.entries(LISTAS_STATUS).map(([campo, lista]) => [campo, lista.itens.map(codigoStatus)])),
            foto_obrigatoria_faturamento_entrada: $("#foto_obrigatoria_faturamento_entrada").is(":checked") ? 'S' : 'N',
            ...dadosWhatsapp()
        };
        // O carrinho obrigatório e as listas de status (separação e conferência) também estão nas Regras das telas:
        // o que foi mudado lá prevalece (senão esta aba gravaria de volta o valor antigo)
        ["habilitar_separacao_caixa", "conferencia_aceita_digitacao", "conferencia_cega"].forEach((campo) => {
            if (regrasGravadas[campo] !== undefined) dadosApp[campo] = regrasGravadas[campo];
        });
        Object.keys(LISTAS_STATUS).forEach((campo) => {
            if (regrasGravadas[campo] !== undefined) {
                dadosApp[campo] = String(regrasGravadas[campo] || "").split(",").filter(Boolean).map(Number);
            }
        });

        // A API devolve o motivo (403 com o caminho da permissão 315.03, 404 se a empresa não está liberada, 422 nos campos)
        const salvarApp = await api_requisicao("POST", "/empresa_parametros", dadosApp);
        if (!salvarApp.ok) {
            btn.prop("disabled", false).html(textoOriginal);
            await avisarErroApi(salvarApp, "Não foi possível gravar os parâmetros do aplicativo");
            return;
        }

        // 2. Salvar Parâmetros de Campos Maestria ERP que foram alterados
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
                promessasCampos.push(api_requisicao("PUT", "/campos/", { id: campoId, ativo: ativoNovo }));
            }
        });

        const falhaCampo = (await Promise.all(promessasCampos)).find((r) => !r.ok);
        if (falhaCampo) {
            btn.prop("disabled", false).html(textoOriginal);
            await avisarErroApi(falhaCampo, "Não foi possível gravar os campos do Maestria ERP");
            return;
        }
        camposOriginais = novosCampos;

        btn.prop("disabled", false).html(textoOriginal);

        Swal.fire({
            title: 'Salvo com sucesso!',
            text: 'Todos os parâmetros da empresa foram salvos com sucesso.',
            icon: 'success',
            confirmButtonText: 'OK'
        }).then(async () => {
            // Acabou de permitir os assistentes de IA: fica na tela, no endereço que falta colar no assistente
            if (regrasGravadas.permitir_assistente_ia === "S" && enderecoAssistente) {
                await carregarRegras(empresaId);
                document.querySelector('[data-complemento="permitir_assistente_ia"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
                return;
            }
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

// Função para remover acentos e caracteres especiais para busca insensível
function normalizarTextoBusca(txt) {
    if (!txt) return "";
    return txt.toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Filtra os cards de parâmetros do aplicativo por título e descrição
function filtrarParametrosAplicativo(termoBusca) {
    const termo = normalizarTextoBusca(termoBusca);
    const cards = $(".card-parametro-app");
    const wrapperLimpar = $("#wrapper_btn_limpar_busca_app");
    const infoBusca = $("#info_busca_parametros_app");
    const emptyState = $("#empty_busca_parametros_app");
    const total = cards.length;

    if (!termo) {
        cards.show();
        wrapperLimpar.hide();
        emptyState.hide();
        infoBusca.html(`<i class="fas fa-sliders-h mr-1 text-primary"></i> ${total} parâmetros disponíveis`);
        return;
    }

    wrapperLimpar.show();
    let visiveis = 0;

    cards.each(function () {
        const card = $(this);
        // Busca tanto no título (h6) quanto na descrição (p, small, badges)
        const titulo = normalizarTextoBusca(card.find("h6").text());
        const descricao = normalizarTextoBusca(card.find("p, small, .badge").text());
        const textoCompleto = `${titulo} ${descricao}`;

        if (textoCompleto.includes(termo)) {
            card.show();
            visiveis++;
        } else {
            card.hide();
        }
    });

    if (visiveis === 0) {
        emptyState.show();
        infoBusca.html(`<span class="text-danger"><i class="fas fa-info-circle mr-1"></i>Nenhum parâmetro encontrado para "<b>${termoBusca}</b>"</span>`);
    } else {
        emptyState.hide();
        infoBusca.html(`<i class="fas fa-filter mr-1 text-info"></i> Exibindo <b>${visiveis}</b> de <b>${total}</b> parâmetros`);
    }
}
