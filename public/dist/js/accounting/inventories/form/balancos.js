import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Novo inventário a partir de balanços encerrados (desktop VENDAS/BALANCOS.pas, "Criar inventário deste balanço" e
 * "Criar inventário retroativo"): lista dos balanços encerrados da empresa (GET /contabil_inventario/balancos). As regras
 * (mesma empresa, produto em um só balanço do setor, data até o encerramento, quantidade que valeu) ficam na API.
 */

let lista = [];
let consulta = 0;

/** Códigos dos balanços marcados. */
export const balancosMarcados = () => $(".balanco-inventario:checked").map((_, el) => Number(el.value)).get();

function desenhar(marcados) {
    const ativos = new Set((marcados || []).map(Number));
    if (!lista.length) {
        $("#lista_balancos").html('<p class="text-muted mb-3">Esta empresa não tem balanço encerrado. Os balanços ficam em Compra e Estoque &gt; Estoque &gt; Balanços.</p>');
        return;
    }
    $("#lista_balancos").html(`<div class="row">${lista.map((b) => {
        const filtros = [b.grupo, b.subgrupo, b.marca].filter(Boolean).join(" · ");
        return `
        <div class="col-12 col-md-6 col-xl-4 mb-2">
            <div class="custom-control custom-checkbox border rounded px-4 py-2 h-100">
                <input type="checkbox" class="custom-control-input balanco-inventario" id="balanco_${escapar(b.codigo)}" value="${escapar(b.codigo)}" ${ativos.has(b.codigo) ? "checked" : ""}>
                <label class="custom-control-label w-100" for="balanco_${escapar(b.codigo)}">
                    <span class="grid-titulo d-block">Balanço ${escapar(b.codigo)} · ${escapar(b.setor_nome || `Setor ${b.setor}`)}</span>
                    <span class="grid-subtitulo d-block">Encerrado em ${escapar(dataBr(b.data_encerramento))} · ${Number(b.contados || 0).toLocaleString("pt-BR")} produto(s) contado(s)</span>
                    ${filtros ? `<span class="grid-subtitulo d-block">${escapar(filtros)}</span>` : ""}
                </label>
            </div>
        </div>`;
    }).join("")}</div>`);
}

/** Carrega os balanços encerrados da empresa e marca os códigos pedidos. */
export async function carregarBalancos(filial, marcados = []) {
    const minha = ++consulta;
    lista = [];
    if (!filial) {
        $("#lista_balancos").html('<p class="text-muted mb-3">Escolha a empresa para ver os balanços encerrados dela.</p>');
        return;
    }
    $("#lista_balancos").html('<p class="text-muted mb-3"><span class="spinner-border spinner-border-sm mr-1"></span>Carregando os balanços encerrados…</p>');
    const r = await api_requisicao("GET", `/contabil_inventario/balancos?${new URLSearchParams({ filial })}`);
    if (minha !== consulta) return;
    if (!r.ok) {
        $("#lista_balancos").html('<p class="text-danger mb-3">Não foi possível carregar os balanços encerrados.</p>');
        avisarErroApi(r, "Não foi possível carregar os balanços encerrados");
        return;
    }
    lista = Array.isArray(r.dados) ? r.dados : [];
    desenhar(marcados);
}

/** Texto curto dos balanços marcados (confirmação). */
export function descreverMarcados() {
    return balancosMarcados().map((codigo) => {
        const b = lista.find((x) => x.codigo === codigo);
        return b ? `${b.codigo} (${b.setor_nome || `setor ${b.setor}`}, encerrado em ${dataBr(b.data_encerramento)})` : String(codigo);
    });
}
