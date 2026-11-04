import { abrirBusca } from "../../../helpers/modal_busca.js";

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function documento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return String(doc ?? "").trim();
}

function campo(idCampo, idTexto, extras = {}) {
    return {
        aoSelecionar: (r) => {
            const { valor, texto } = extras.formatar(r);
            $("#" + idCampo).val(valor).trigger("change");
            $("#" + idTexto).text(texto).removeClass("is-invalid");
            if (extras.depois) extras.depois(r);
        },
        aoLimpar: () => {
            $("#" + idCampo).val("").trigger("change");
            $("#" + idTexto).text("");
            if (extras.depois) extras.depois(null);
        },
        temValor: () => !!$("#" + idCampo).val(),
    };
}

const itemEmpresa = (r) => {
    const fantasia = textoValido(r.nome_fantasia || r.nome_reduz);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao || `Empresa ${r.codigo}`,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: [r.cidade, r.uf || r.estado].filter(Boolean).join(" - ") }
        ]
    };
};

const itemBanco = (r) => {
    return {
        codigo: r.codigo,
        titulo: `${r.codigo} - ${r.nome || "(Sem nome)"}`
    };
};

function ModalFilial() {
    abrirBusca({
        titulo: "Empresa / Filial",
        endpoint: "/empresa/",
        params: { situacao: "A" },
        placeholder: "Código, nome, razão social ou CNPJ",
        ordem: { campo: "codigo", ordem: "asc" },
        item: itemEmpresa,
        ...campo("filial_id", "filial-texto", {
            formatar: (r) => ({
                valor: r.codigo,
                texto: `${r.codigo} / ${r.razao_social || r.nome_fantasia || r.nome_reduz}`
            })
        })
    });
}

function ModalBancos() {
    abrirBusca({
        titulo: "Banco",
        endpoint: "/banco/",
        params: { situacao: "A" },
        placeholder: "Código ou nome do banco",
        ordem: { campo: "codigo", ordem: "asc" },
        item: itemBanco,
        ...campo("banco_id", "banco-texto", {
            formatar: (r) => ({
                valor: r.codigo,
                texto: `${r.codigo} / ${r.nome}`
            })
        })
    });
}

const itemPlano = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    subtitulo: r.cod_contabil || "",
    selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
});

const itemFornecedor = (r) => {
    const fantasia = textoValido(r.nome_fantasia);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao || `Fornecedor ${r.codigo}`,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: [r.cidade, r.estado].filter(Boolean).join(" - ") },
        ],
    };
};

// Buscas da seção Conciliadora (texto "código - nome", o mesmo formato devolvido pela API ao carregar)
const BUSCAS_CONCILIADORA = {
    fornecedor: {
        titulo: "Fornecedor da taxa", endpoint: "/fornecedor/", params: { ativo: "S" }, placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" }, ordemBusca: { campo: "nome_exibicao", ordem: "asc" }, item: itemFornecedor,
        nome: (r) => textoValido(r.nome_fantasia) || textoValido(r.razao_social),
    },
    plano: {
        titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: itemPlano, nome: (r) => r.nome,
    },
    centro: {
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), nome: (r) => r.nome,
    },
    tipo: {
        titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), nome: (r) => r.nome,
    },
};

// Contabilidade (rotas próprias do cadastro de contas movimento na API)
const BUSCAS_CONTABEIS = {
    conta_contabil: {
        titulo: "Conta contábil", endpoint: "/contas_movimento/busca/conta_contabil", placeholder: "Nome, código contábil ou reduzido",
        item: (r) => ({
            codigo: r.codigo, titulo: r.nome, subtitulo: r.cod_contabil || "",
            detalhes: [{ icone: "fa-hashtag", texto: `Reduzido ${r.codigo}` }, { icone: "fa-link", texto: r.cod_relacional && r.cod_relacional !== "0" ? `Ext. ${r.cod_relacional}` : "" }],
        }),
        nome: (r) => [r.cod_contabil, r.nome].filter(Boolean).join(" "),
    },
    historico: {
        titulo: "Histórico contábil", endpoint: "/contas_movimento/busca/historico_contabil", placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, detalhes: [{ icone: "fa-link", texto: r.cod_relacional && r.cod_relacional !== "0" ? `Ext. ${r.cod_relacional}` : "" }] }),
        nome: (r) => r.nome,
    },
};

function buscaDoCampo(campo) {
    if (campo.startsWith("conta_contabil")) return BUSCAS_CONTABEIS.conta_contabil;
    if (campo.startsWith("historico")) return BUSCAS_CONTABEIS.historico;
    if (campo.startsWith("fornecedor")) return BUSCAS_CONCILIADORA.fornecedor;
    if (campo.startsWith("plano")) return BUSCAS_CONCILIADORA.plano;
    if (campo.startsWith("centro")) return BUSCAS_CONCILIADORA.centro;
    return BUSCAS_CONCILIADORA.tipo;
}

// Busca de um campo de vínculo da tela (Conciliadora, Pix e Contabilidade), escolhida pelo nome do campo
function ModalConciliadora(campoId) {
    const { nome, ...busca } = buscaDoCampo(campoId);
    abrirBusca({
        ...busca,
        ...campo(campoId, campoId + "-texto", {
            formatar: (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${textoValido(nome(r)) || "(sem nome)"}` }),
        }),
    });
}

export { ModalFilial, ModalBancos, ModalConciliadora, ModalConciliadora as ModalVinculo };
