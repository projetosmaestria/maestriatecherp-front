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

export { ModalFilial, ModalBancos };
