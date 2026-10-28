import { abrirBusca } from "../../../helpers/modal_busca.js";

// Buscas do cadastro de veículo. Cada campo é um par: código oculto (#campo) + texto (#campo_texto).
// O texto gravado é o mesmo formato usado ao carregar o veículo salvo (textos.* abaixo).

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const cidadeUf = (r) => [r.cidade, r.estado].filter(Boolean).join(" - ");

function documento(doc) {
    const d = String(doc ?? "").replace(/\D/g, "");
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return String(doc ?? "").trim();
}

const textos = {
    marca: (r) => `${r.codigo} - ${r.descricao}`,
    modelo: (r) => `${r.codigo} - ${r.descricao}`,
    cliente: (r) => `${r.codigo} - ${textoValido(r.apelido) || textoValido(r.nome)}`,
    fornecedor: (r) => `${r.codigo} - ${textoValido(r.nome_fantasia) || textoValido(r.razao_social)}`,
    simples: (r) => `${r.codigo} - ${r.descricao}`,
};

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "").trigger("change");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

// Opções comuns: gravar no campo, permitir "Remover seleção" e avisar o formulário
function campo(nome, formatar, depois) {
    return {
        aoSelecionar: (r) => {
            // Tipos de veículo e dispositivos usam "id" no lugar de "codigo"
            definir(nome, r.codigo ?? r.id, formatar(r));
            if (depois) depois(r);
        },
        aoLimpar: () => {
            definir(nome, "", "");
            if (depois) depois(null);
        },
        temValor: () => !!$("#" + nome).val(),
    };
}

const itemCliente = (r) => {
    const fantasia = textoValido(r.apelido);
    const razao = textoValido(r.nome);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [{ icone: "fa-id-card", texto: documento(r.doc) }, { icone: "fa-map-marker-alt", texto: cidadeUf(r) }],
    };
};

const itemFornecedor = (r) => {
    const fantasia = textoValido(r.nome_fantasia);
    const razao = textoValido(r.razao_social);
    return {
        codigo: r.codigo,
        titulo: fantasia || razao,
        subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
        detalhes: [{ icone: "fa-id-card", texto: documento(r.cnpj) }, { icone: "fa-map-marker-alt", texto: cidadeUf(r) }],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
};

function buscarFornecedor(nome, titulo) {
    abrirBusca({
        titulo,
        endpoint: "/fornecedor/",
        params: { ativo: "S" },
        placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: itemFornecedor,
        ...campo(nome, textos.fornecedor),
    });
}

// aoTrocarMarca: o formulário limpa o modelo quando a marca muda
function criarBuscas({ aoTrocarMarca }) {
    return {
        marca_id: () => abrirBusca({
            titulo: "Selecionar marca",
            endpoint: "/marca_veic/",
            placeholder: "Nome ou código da marca",
            ordem: { campo: "descricao", ordem: "asc" },
            item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_modelos) || 0} modelo(s)` }),
            ...campo("marca_id", textos.marca, aoTrocarMarca),
        }),
        modelo_id: () => {
            const marca = $("#marca_id").val();
            if (!marca) {
                toastr["info"]("Escolha a marca primeiro.");
                return;
            }
            abrirBusca({
                titulo: `Modelos de ${$("#marca_id_texto").val().replace(/^\d+ - /, "")}`,
                endpoint: "/modelo_veic/",
                params: { marca_id: marca },
                placeholder: "Nome ou código do modelo",
                ordem: { campo: "descricao", ordem: "asc" },
                item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_veiculos) || 0} veículo(s)` }),
                ...campo("modelo_id", textos.modelo),
            });
        },
        tipo_veiculo: () => abrirBusca({
            titulo: "Tipo de veículo",
            endpoint: "/tipo_veiculos/",
            placeholder: "Descrição ou código",
            ordem: { campo: "descricao", ordem: "asc" },
            item: (t) => ({ codigo: t.codigo || t.id, titulo: t.descricao }),
            ...campo("tipo_veiculo", (t) => `${t.codigo || t.id} - ${t.descricao}`),
        }),
        cliente_id: () => abrirBusca({
            titulo: "Cliente dono do veículo",
            endpoint: "/cliente/",
            params: { ativo: "S" },
            placeholder: "Nome, CPF/CNPJ, cidade ou código",
            ordem: { campo: "codigo", ordem: "desc" },
            ordemBusca: { campo: "apelido", ordem: "asc" },
            item: itemCliente,
            ...campo("cliente_id", textos.cliente),
        }),
        transportadora_id: () => buscarFornecedor("transportadora_id", "Transportadora"),
        proprietario_id: () => buscarFornecedor("proprietario_id", "Proprietário do veículo"),
        reboque_proprietario_id: () => buscarFornecedor("reboque_proprietario_id", "Proprietário do reboque"),
        device_id: () => abrirBusca({
            titulo: "Dispositivo de rastreamento",
            endpoint: "/device/",
            placeholder: "Descrição ou código",
            ordem: { campo: "descricao", ordem: "asc" },
            item: (d) => ({ codigo: d.id || d.codigo, titulo: d.descricao, detalhes: [{ icone: "fa-sim-card", texto: d.imei ? `IMEI ${d.imei}` : "" }] }),
            ...campo("device_id", (d) => `${d.id || d.codigo} - ${d.descricao}`),
        }),
    };
}

export { criarBuscas, definir, textos };
