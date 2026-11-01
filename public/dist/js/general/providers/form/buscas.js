import { abrirBusca } from "../../../helpers/modal_busca.js";

// Buscas do cadastro de fornecedor. Cada uma grava o código no campo oculto e o texto no mesmo formato
// usado ao carregar um fornecedor salvo (ver CarregaOutrosDados, CarregaBancos e CarregaIntegracao).

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const data = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10).split("-").reverse().join("/") : "");
const periodo = (inicio, fim) => [data(inicio), data(fim)].filter(Boolean).join(" a ");

function telefone(t) {
    const d = String(t ?? "").replace(/\D/g, "");
    return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? t : "";
}

function documento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return String(doc ?? "").trim();
}

const cidadeUf = (r) => [r.cidade, r.estado].filter(Boolean).join(" - ");

// Grava o valor escolhido no par campo oculto + texto e permite remover a seleção
function campo(idCampo, idTexto, extras = {}) {
    return {
        aoSelecionar: (r) => {
            const { valor, texto } = extras.formatar(r);
            $("#" + idCampo).val(valor).trigger("change");
            $("#" + idTexto).text(texto).removeClass("is-invalid");
            if (extras.depois) extras.depois();
        },
        aoLimpar: () => {
            $("#" + idCampo).val("").trigger("change");
            $("#" + idTexto).text("");
            if (extras.depois) extras.depois();
        },
        temValor: () => !!$("#" + idCampo).val(),
    };
}

// ---------- Itens (o que aparece em cada cartão) ----------

const itemFornecedor = (r) => {
    const fantasia = textoValido(r.nome_fantasia);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: cidadeUf(r) },
            { icone: "fa-phone-alt", texto: telefone(r.telefone) },
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
};

const itemCliente = (r) => {
    const fantasia = textoValido(r.apelido);
    const razao = textoValido(r.nome);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.doc) },
            { icone: "fa-map-marker-alt", texto: cidadeUf(r) },
            { icone: "fa-phone-alt", texto: telefone(r.telefone) },
        ],
    };
};

const itemSimples = (r) => ({ codigo: r.codigo, titulo: r.nome });

const itemPlanoFinanceiro = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
});

const itemProjeto = (r) => ({
    codigo: r.id_projeto,
    titulo: r.descricao,
    detalhes: [{ icone: "fa-calendar-alt", texto: periodo(r.data_inicio_estimado, r.data_fim_estimado) }],
});

const itemAtividadeProjeto = (r) => ({
    codigo: r.id_atividade,
    titulo: r.descricao,
    detalhes: [{ icone: "fa-calendar-alt", texto: periodo(r.data_inicio_estimado, r.data_fim_estimado) }],
});

const itemTipoRecebimento = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    detalhes: [
        { icone: "fa-building", texto: r.filial ? `Filial ${r.filial}` : "" },
        { icone: "fa-file-invoice-dollar", texto: r.cobranca === "S" ? "Gera cobrança" : "" },
        { icone: "fa-money-bill-wave", texto: r.dinheiro === "S" ? "Dinheiro" : "" },
    ],
});

const itemFormaPagamento = (r) => {
    const parcelas = parseInt(r.num_parcelas, 10) || 0;
    const prazo = parseFloat(r.prazo_medio) || 0;
    const desconto = parseFloat(r.desconto) || 0;
    const acrescimo = parseFloat(r.acrescimo) || 0;
    return {
        codigo: r.codigo,
        titulo: r.descricao,
        detalhes: [
            { icone: "fa-list-ol", texto: parcelas ? `${parcelas} ${parcelas === 1 ? "parcela" : "parcelas"}` : "" },
            { icone: "fa-clock", texto: prazo ? `prazo médio ${prazo.toLocaleString("pt-BR")} dias` : "à vista" },
            { icone: "fa-percent", texto: desconto ? `desconto ${desconto.toLocaleString("pt-BR")}%` : "" },
            { icone: "fa-percent", texto: acrescimo ? `acréscimo ${acrescimo.toLocaleString("pt-BR")}%` : "" },
        ],
    };
};

const itemEmpresa = (r) => {
    const fantasia = textoValido(r.nome_fantasia) || textoValido(r.nome_reduz);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: cidadeUf(r) },
        ],
    };
};

// ---------- Buscas ----------

const codigoNome = (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` });
const codigoRazao = (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.razao_social}` });

function ModalAtividades() {
    abrirBusca({
        titulo: "Atividade econômica (CNAE)",
        endpoint: "/atividade/",
        params: { ativo: "S" },
        placeholder: "Descrição ou código CNAE",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ titulo: r.nome, subtitulo: `CNAE ${r.cnae}` }),
        ...campo("cnae", "cnae-texto", { formatar: (r) => ({ valor: r.codigo, texto: `${r.cnae} - ${r.nome}` }) }),
    });
}

function ModalClientes() {
    abrirBusca({
        titulo: "Cliente de origem",
        endpoint: "/cliente/",
        params: { ativo: "S" },
        placeholder: "Nome, CNPJ/CPF, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "apelido", ordem: "asc" },
        item: itemCliente,
        ...campo("cliente_copia_id", "cliente_copia-texto", { formatar: codigoNome }),
    });
}

function ModalTransportadoras() {
    abrirBusca({
        titulo: "Transportadora",
        endpoint: "/fornecedor/",
        params: { ativo: "S" },
        placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: itemFornecedor,
        ...campo("transportadora_id", "transportadora-texto", { formatar: codigoRazao }),
    });
}

function ModalRedeGrupos() {
    abrirBusca({
        titulo: "Rede/Grupo",
        endpoint: "/rede_grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemSimples,
        ...campo("rede_grupo_id", "rede_grupo-texto", { formatar: codigoNome }),
    });
}

function ModalDeparts() {
    abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemSimples,
        ...campo("depart_id", "depart-texto", { formatar: codigoNome }),
    });
}

function ModalCentrosCusto() {
    abrirBusca({
        titulo: "Conta financeira",
        endpoint: "/plano_financeiro/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemPlanoFinanceiro,
        ...campo("centro_custo_id", "centro_custo-texto", { formatar: codigoNome }),
    });
}

function ModalProjetos() {
    abrirBusca({
        titulo: "Projeto",
        endpoint: "/projeto/",
        params: { ativo: "S" },
        placeholder: "Descrição do projeto",
        ordem: { campo: "id_projeto", ordem: "desc" },
        item: itemProjeto,
        // Trocar o projeto invalida a atividade escolhida
        ...campo("projeto_id", "projeto-texto", {
            formatar: (r) => ({ valor: r.id_projeto, texto: `${r.id_projeto} - ${r.descricao}` }),
            depois: () => { $("#atividade_id").val(""); $("#atividade-texto").text(""); },
        }),
    });
}

function ModalProjetoAtividades() {
    const projeto = $("#projeto_id").val();
    abrirBusca({
        titulo: projeto ? `Atividades do projeto ${projeto}` : "Atividade do projeto",
        endpoint: "/projeto_atividade/",
        params: () => (projeto ? { id_projeto: projeto } : {}),
        placeholder: "Descrição da atividade",
        ordem: { campo: "id_atividade", ordem: "desc" },
        item: itemAtividadeProjeto,
        ...campo("atividade_id", "atividade-texto", { formatar: (r) => ({ valor: r.id_atividade, texto: `${r.id_atividade} - ${r.descricao}` }) }),
    });
}

function ModalFormaPgtoCA() {
    abrirBusca({
        titulo: "Forma de pagamento",
        endpoint: "/forma_pagamento/",
        params: { ativo: "S" },
        placeholder: "Descrição ou código (ex.: 30/60)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemFormaPagamento,
        ...campo("forma_pgto_compra_automatica_id", "forma_pgto_compra_automatica-texto", { formatar: (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.descricao}` }) }),
    });
}

function ModalTipoPgtoCA() {
    abrirBusca({
        titulo: "Tipo de pagamento",
        endpoint: "/tipo_recebimento/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemTipoRecebimento,
        ...campo("tipo_pgto_compra_automatica_id", "tipo_pgto_compra_automatica-texto", { formatar: codigoNome }),
    });
}

function ModalBancos() {
    abrirBusca({
        titulo: "Banco",
        endpoint: "/banco/",
        params: { ativo: "S" },
        placeholder: "Nome ou código do banco",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemSimples,
        ...campo("banco", "banco-texto", { formatar: codigoNome }),
    });
}

// ---------- Integrações ----------

function ModalMarketplace() {
    abrirBusca({
        titulo: "Marketplace/Intermediador",
        endpoint: "/fornecedor/",
        params: { ativo: "S" },
        placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: itemFornecedor,
        ...campo("marketplace_id", "marketplace_id-texto", { formatar: codigoRazao }),
    });
}

function ModalFilial() {
    abrirBusca({
        titulo: "Filial",
        endpoint: "/empresa/",
        params: { ativo: "S" },
        placeholder: "Nome, CNPJ ou código",
        ordem: { campo: "codigo", ordem: "asc" },
        item: itemEmpresa,
        ...campo("transportadora_mercos_filial", "transportadora_mercos_filial-texto", { formatar: codigoRazao }),
    });
}

function ModalTipoPgtoInt() {
    abrirBusca({
        titulo: "Tipo de pagamento (split)",
        endpoint: "/tipo_recebimento/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemTipoRecebimento,
        ...campo("tipo_pagamento_split_id", "tipo_pagamento_split-texto", { formatar: codigoNome }),
    });
}

function ModalPlanoFinanceiroInt() {
    abrirBusca({
        titulo: "Plano financeiro (split)",
        endpoint: "/plano_financeiro/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemPlanoFinanceiro,
        ...campo("plano_financeiro_split_id", "plano_financeiro_split-texto", { formatar: codigoNome }),
    });
}

function ModalCentrosCustoInt() {
    abrirBusca({
        titulo: "Centro de custo (split)",
        endpoint: "/centro_custo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemSimples,
        ...campo("centro_custo_split_id", "centro_custo_split-texto", { formatar: codigoNome }),
    });
}

function ModalProjetoInt() {
    abrirBusca({
        titulo: "Projeto (split)",
        endpoint: "/projeto/",
        params: { ativo: "S" },
        placeholder: "Descrição do projeto",
        ordem: { campo: "id_projeto", ordem: "desc" },
        item: itemProjeto,
        ...campo("projeto_split_id", "projeto_split-texto", {
            formatar: (r) => ({ valor: r.id_projeto, texto: `${r.id_projeto} - ${r.descricao}` }),
            depois: () => { $("#atividade_split_id").val(""); $("#atividade_split-texto").text(""); },
        }),
    });
}

function ModalAtividadeInt() {
    const projeto = $("#projeto_split_id").val();
    abrirBusca({
        titulo: projeto ? `Atividades do projeto ${projeto}` : "Atividade do projeto (split)",
        endpoint: "/projeto_atividade/",
        params: () => (projeto ? { id_projeto: projeto } : {}),
        placeholder: "Descrição da atividade",
        ordem: { campo: "id_atividade", ordem: "desc" },
        item: itemAtividadeProjeto,
        ...campo("atividade_split_id", "atividade_split-texto", { formatar: (r) => ({ valor: r.id_atividade, texto: `${r.id_atividade} - ${r.descricao}` }) }),
    });
}

export {
    ModalAtividades, ModalClientes, ModalTransportadoras, ModalRedeGrupos, ModalDeparts, ModalCentrosCusto, ModalProjetos,
    ModalProjetoAtividades, ModalFormaPgtoCA, ModalTipoPgtoCA, ModalBancos, ModalMarketplace, ModalFilial, ModalTipoPgtoInt,
    ModalPlanoFinanceiroInt, ModalCentrosCustoInt, ModalProjetoInt, ModalAtividadeInt,
};
