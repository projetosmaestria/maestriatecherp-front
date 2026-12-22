import { consultarApi } from "../../../helpers/api/consulta.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Notas de saída para gerar CT-e (GET /consulta_cte/cadastro/lote/notas): filtros, lista com caixa de seleção e "Carregar mais".
 * As marcadas continuam marcadas quando o filtro muda. A nota que já está num CT-e aparece só em "Todas" e não pode ser marcada.
 *
 *   criarNotas({ limite, aoMudar })   carregar(), marcadas() → códigos, desmarcar(codigos)
 */
const POR_PAGINA = 50;

export function criarNotas({ limite, aoMudar }) {
    const marcadas = new Map();
    let notas = [];
    let total = 0;
    let pedido = 0;
    let espera = null;

    const livres = () => notas.filter((n) => !n.cte);

    function resumo() {
        const soma = [...marcadas.values()].reduce((s, n) => s + n.total, 0);
        $("#resumo_notas").text([`${total} ${total === 1 ? "nota" : "notas"}`, marcadas.size ? `${marcadas.size} ${marcadas.size === 1 ? "marcada" : "marcadas"} (${moeda(soma)})` : ""].filter(Boolean).join(" · "));
        const visiveis = livres();
        const quantas = visiveis.filter((n) => marcadas.has(n.codigo)).length;
        $("#marcar_todas").prop({ checked: visiveis.length > 0 && quantas === visiveis.length, indeterminate: quantas > 0 && quantas < visiveis.length });
    }

    function linha(n) {
        const caixa = n.cte ? "" : `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input nota-marcar" id="nota_${n.codigo}" data-codigo="${n.codigo}" ${marcadas.has(n.codigo) ? "checked" : ""}>
            <label class="custom-control-label" for="nota_${n.codigo}"><span class="sr-only">Marcar a nota ${n.numero}</span></label></div>`;
        return `<tr class="${n.cte ? "text-muted" : "nota-livre"}"><td>${caixa}</td>
            <td><div class="grid-numero">${n.numero}</div><div class="grid-subtitulo">${escapar(dataBr(n.emissao))}</div></td>
            <td><div class="grid-titulo">${escapar(n.destinatario)}</div><div class="grid-subtitulo">${escapar([n.cidade, n.uf].filter(Boolean).join("/"))}${n.cte ? ` · já está no CT-e ${n.cte}` : ""}</div></td>
            <td class="d-none d-md-table-cell">${escapar(n.frete_nome)}</td><td class="text-right grid-numero text-nowrap">${moeda(n.total)}</td></tr>`;
    }

    function desenhar() {
        $("#lista_notas").html(notas.length ? `<table class="table grid-padrao mb-0"><thead><tr>
            <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="marcar_todas"><label class="custom-control-label" for="marcar_todas"><span class="sr-only">Marcar todas</span></label></div></th>
            <th>Nota</th><th>Destinatário</th><th class="d-none d-md-table-cell">Frete da nota</th><th class="text-right">Total</th></tr></thead><tbody>${notas.map(linha).join("")}</tbody></table>`
            : '<p class="text-muted px-3 pb-3 mb-0">Nenhuma nota autorizada sem CT-e com estes filtros.</p>');
        $("#mais_notas").toggleClass("d-none", notas.length >= total);
        resumo();
    }

    async function carregar({ mais = false } = {}) {
        const meu = ++pedido;
        const r = await consultarApi("/consulta_cte/cadastro/lote/notas", {
            texto: $("#nota_texto").val().trim(), filial: $("#nota_empresa").val(), de: $("#nota_de").val(), ate: $("#nota_ate").val(), com_cte: $("#nota_com_cte").val(),
            offset: mais ? notas.length : 0, limit: POR_PAGINA,
        });
        if (meu !== pedido) return;
        if (!r.ok) {
            notas = [];
            total = 0;
            desenhar();
            $("#lista_notas").html(`<p class="text-danger px-3 pb-3 mb-0">${r.status === 422 ? escapar(r.mensagem) : "Não foi possível carregar as notas. Tente de novo."}</p>`);
            return;
        }
        notas = mais ? [...notas, ...r.dados.notas] : r.dados.notas;
        total = r.dados.total;
        desenhar();
    }

    function marcar(n, sim) {
        if (!sim) marcadas.delete(n.codigo);
        else if (marcadas.size >= limite && !marcadas.has(n.codigo)) return false;
        else marcadas.set(n.codigo, n);
        return true;
    }
    const avisarLimite = () => toastr["warning"](`São no máximo ${limite} notas por vez.`);

    $("#lista_notas").on("change", ".nota-marcar", function () {
        if (!marcar(notas.find((n) => n.codigo === Number(this.dataset.codigo)), this.checked)) { this.checked = false; avisarLimite(); }
        resumo();
        aoMudar();
    }).on("click", "tr.nota-livre td", function (e) {
        // A linha inteira marca; a caixa e o rótulo já fazem isso sozinhos
        if (!$(e.target).closest(".custom-control").length) $(this).closest("tr").find(".nota-marcar").trigger("click");
    }).on("change", "#marcar_todas", function () {
        const sim = this.checked;
        if (livres().filter((n) => !marcar(n, sim)).length) avisarLimite();
        desenhar();
        aoMudar();
    });
    $("#nota_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(carregar, 400); });
    $(".nota-filtro").on("change", () => carregar());
    $("#btn_mais_notas").on("click", () => carregar({ mais: true }));

    return {
        carregar, marcadas: () => [...marcadas.keys()],
        desmarcar: (codigos) => { codigos.forEach((c) => marcadas.delete(Number(c))); resumo(); },
    };
}
