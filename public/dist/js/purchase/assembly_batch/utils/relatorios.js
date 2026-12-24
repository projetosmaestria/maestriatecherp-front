import { base, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Opções dos relatórios de Lotes de montagem: a ficha do lote (componentes por produto, somados ou sem; estoque atual;
 * custos com 063.09) e a relação de lotes (agrupamento, componentes somados e formato). As últimas opções ficam no
 * navegador, por empresa e usuário (data-chave-preferencias da .tela).
 */

const chave = (nome) => `lotes_montagem_${nome}:${document.querySelector(".tela")?.getAttribute("data-chave-preferencias") || ""}`;
const ler = (nome, padrao) => { try { return { ...padrao, ...(JSON.parse(localStorage.getItem(chave(nome)) || "null") || {}) }; } catch (e) { return padrao; } };
const guardar = (nome, valor) => { try { localStorage.setItem(chave(nome), JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };

const opcao = (id, rotulo, opcoes, atual) => `
    <div class="form-group text-left mb-3">
        <label for="${id}">${escapar(rotulo)}</label>
        <select id="${id}" class="form-control">${opcoes.map(([v, t]) => `<option value="${v}"${v === atual ? " selected" : ""}>${escapar(t)}</option>`).join("")}</select>
    </div>`;
const marca = (id, rotulo, ajuda, ligada) => `
    <div class="custom-control custom-switch text-left mb-2">
        <input type="checkbox" class="custom-control-input" id="${id}"${ligada ? " checked" : ""}>
        <label class="custom-control-label font-weight-normal" for="${id}">${escapar(rotulo)}<small class="d-block text-muted">${escapar(ajuda)}</small></label>
    </div>`;
const valor = (id) => document.getElementById(id).value;
const marcada = (id) => document.getElementById(id).checked;

/** Pergunta as opções e abre a ficha dos lotes em PDF. */
export async function imprimirFicha(codigos) {
    const o = ler("ficha", { componentes: "produto", estoque: false, custos: false });
    const c = await Swal.fire({
        title: codigos.length === 1 ? `Ficha do lote ${escapar(codigos[0])}` : `Ficha de ${codigos.length} lotes`,
        html: opcao("ficha_componentes", "Componentes", [["produto", "De cada produto"], ["somados", "Somados no lote"], ["sem", "Não mostrar"]], o.componentes)
            + marca("ficha_estoque", "Estoque atual dos componentes", "Soma dos setores do estoque atual das empresas liberadas para você.", o.estoque)
            + marca("ficha_custos", "Custos dos componentes", "Exige a permissão 063.09 - Visualizar custos nos relatórios.", o.custos),
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        didOpen: () => {
            const ajustar = () => { document.getElementById("ficha_estoque").disabled = valor("ficha_componentes") === "sem"; };
            document.getElementById("ficha_componentes").addEventListener("change", ajustar);
            ajustar();
        },
        preConfirm: () => ({ componentes: valor("ficha_componentes"), estoque: marcada("ficha_estoque"), custos: marcada("ficha_custos") }),
    });
    if (!c.isConfirmed) return;
    guardar("ficha", c.value);
    const { componentes, estoque, custos } = c.value;
    window.open(`${base()}/purchase/assembly_batch/imprimir?${new URLSearchParams({ codigos: codigos.join(","), componentes, estoque: estoque ? 1 : "", custos: custos ? 1 : "" })}`, "_blank");
}

/** Opções da relação de lotes: { agrupar, composicao, formato } ou null. */
export async function escolherRelacao(selecionados) {
    const o = ler("relacao", { agrupar: "lote", composicao: false, formato: "pdf" });
    const c = await Swal.fire({
        title: "Relação de lotes",
        html: `<p class="text-left small text-muted">${selecionados ? `${selecionados === 1 ? "O lote selecionado" : `Os ${selecionados} lotes selecionados`}, um produto por linha.` : "Todos os lotes dos filtros da tela, um produto por linha."}</p>`
            + opcao("relacao_agrupar", "Agrupar por", [["lote", "Lote"], ["produto", "Produto"], ["cliente", "Cliente"], ["pedido", "Pedido"]], o.agrupar)
            + opcao("relacao_formato", "Formato", [["pdf", "PDF, com subtotais"], ["xlsx", "Planilha Excel (XLSX)"], ["csv", "CSV"]], o.formato)
            + marca("relacao_composicao", "Componentes somados", "A quantidade de cada componente nos lotes da relação e o estoque atual dele.", o.composicao),
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        preConfirm: () => ({ agrupar: valor("relacao_agrupar"), formato: valor("relacao_formato"), composicao: marcada("relacao_composicao") }),
    });
    if (!c.isConfirmed) return null;
    guardar("relacao", c.value);
    return c.value;
}
