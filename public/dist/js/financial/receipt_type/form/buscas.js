import { abrirBusca } from "../../../helpers/modal_busca.js";

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const TIPOS_CONTA = { B: "Bancária", C: "Caixa", F: "Financeira", T: "Transição" };

function documento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    return String(doc ?? "").trim();
}

// Texto gravado no campo: o mesmo formato usado ao carregar o registro salvo ("código - nome")
const codigoNome = (codigo, nome) => (codigo ? `${codigo} - ${textoValido(nome) || "(sem nome)"}` : "");

const itemEmpresa = (r) => {
    const fantasia = textoValido(r.nome_fantasia || r.nome_reduz);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao || `Empresa ${r.codigo}`,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [
            { icone: "fa-id-card", texto: documento(r.cnpj) },
            { icone: "fa-map-marker-alt", texto: [r.cidade, r.uf || r.estado].filter(Boolean).join(" - ") },
        ],
    };
};

const itemConta = (r) => ({
    codigo: r.codigo,
    titulo: textoValido(r.nome) || `Conta ${r.codigo}`,
    detalhes: [
        { icone: "fa-building", texto: r.filial ? `Filial ${r.filial}${r.empresa_nome ? " - " + r.empresa_nome : ""}` : "" },
        { icone: "fa-university", texto: TIPOS_CONTA[r.tipo_conta] || "" },
        { icone: "fa-hashtag", texto: [r.agencia ? `Ag. ${r.agencia}` : "", r.conta ? `Cc. ${r.conta}` : ""].filter(Boolean).join(" · ") },
    ],
});

const itemPlano = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    subtitulo: r.cod_contabil || "",
    selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
});

const itemSimples = (r) => ({ codigo: r.codigo, titulo: r.nome });

const itemTipo = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    detalhes: [{ icone: "fa-building", texto: r.filial ? `Filial ${r.filial}${r.nome_filial ? " - " + r.nome_filial : ""}` : "" }],
});

// Configuração da busca de cada tipo de campo (pelo prefixo do nome)
const BUSCAS = {
    filial: {
        titulo: "Empresa / Filial", endpoint: "/empresa/", params: { situacao: "A" }, placeholder: "Código, nome, razão social ou CNPJ",
        ordem: { campo: "codigo", ordem: "asc" }, item: itemEmpresa,
        texto: (r) => codigoNome(r.codigo, r.nome_reduz || r.nome_fantasia || r.razao_social),
    },
    conta: {
        titulo: "Conta movimento", endpoint: "/contas_movimento/", params: { ativa: "S" }, placeholder: "Nome ou código da conta",
        ordem: { campo: "nome", ordem: "asc" }, item: itemConta, texto: (r) => codigoNome(r.codigo, r.nome),
    },
    plano_financeiro: {
        titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: itemPlano, texto: (r) => codigoNome(r.codigo, r.nome),
    },
    centro_custo: {
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: itemSimples, texto: (r) => codigoNome(r.codigo, r.nome),
    },
    tipo_pagamento: {
        titulo: "Tipo de pagamento/recebimento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: itemTipo, texto: (r) => codigoNome(r.codigo, r.nome),
    },
};

function configuracao(campo) {
    if (campo === "filial") return BUSCAS.filial;
    if (campo.startsWith("conta")) return BUSCAS.conta;
    if (campo.startsWith("plano_financeiro")) return BUSCAS.plano_financeiro;
    if (campo.startsWith("centro_custo")) return BUSCAS.centro_custo;
    return BUSCAS.tipo_pagamento;
}

function abrirBuscaCampo(campo, aoAlterar) {
    const { texto, ...busca } = configuracao(campo);
    abrirBusca({
        ...busca,
        aoSelecionar: (r) => {
            $("#" + campo).val(r.codigo);
            $("#" + campo + "-texto").text(texto(r)).removeClass("is-invalid");
            aoAlterar();
        },
        aoLimpar: () => {
            $("#" + campo).val("");
            $("#" + campo + "-texto").text("");
            aoAlterar();
        },
        temValor: () => !!$("#" + campo).val(),
    });
}

export { abrirBuscaCampo, codigoNome };
