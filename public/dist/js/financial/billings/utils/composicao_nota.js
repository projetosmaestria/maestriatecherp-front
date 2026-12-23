import { janela, consultar, falhou, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { TIPOS } from "./composicao.js";

/*
 * Outras despesas ao lançar a nota de entrada (computador e celular), como o faturamento do SAX desktop (NF.pas: botão
 * ao lado de "Outras despesas", _Shared/EditOutrasDesp.pas): o valor é digitado direto ou montado pela composição
 * (despesas ativas de Vendas > Cadastros > Composição de outras despesas). Com a composição o campo fica só leitura;
 * "Remover composição" libera de novo. O total da nota soma as outras despesas; a API confere a composição, reparte o
 * valor entre os itens e grava (POST /faturamentos: valor_outras_despesas + composicao_despesas).
 */

let valor = 0;
let composicao = null; // [{ codigo, descricao, tipo, valor }] quando montado pela composição
let aoMudar = () => {};

const centavos = (v) => Math.round((Number(v) || 0) * 100);
/** "1.234,56" / "30,5" / "30.5" → número; vazio → 0; texto inválido → NaN. */
function lerNumero(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}
const formatar = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Valor de outras despesas da nota (R$). */
export const valorOutrasDespesas = () => centavos(valor) / 100;

/** Campos da gravação (POST /faturamentos). */
export function dadosOutrasDespesas() {
    return {
        valor_outras_despesas: valorOutrasDespesas(),
        ...(composicao ? { composicao_despesas: composicao.map((d) => ({ despesa: d.codigo, valor: d.valor })) } : {}),
    };
}

function desenharCampo() {
    const $campo = $("#outras_despesas");
    $campo.prop("readonly", Boolean(composicao));
    if (!$campo.is(":focus") || composicao) $campo.val(formatar(valor));
    const $resumo = $("#resumo_composicao_despesas").empty();
    if (composicao) {
        const n = composicao.length;
        $resumo.append(
            $("<span>").text(`Composta por ${n} despesa${n === 1 ? "" : "s"}. `),
            $('<a href="#" role="button" class="text-nowrap">Remover composição</a>').on("click", (e) => {
                e.preventDefault();
                composicao = null;
                desenharCampo();
                $("#outras_despesas").trigger("focus");
            }),
        );
    }
}

function mudar(novo) {
    valor = novo;
    desenharCampo();
    aoMudar(valorOutrasDespesas());
}

/** Valor vindo de fora (XML do fornecedor): substitui o digitado e a composição. */
export function definirOutrasDespesas(novo) {
    composicao = null;
    mudar(Number(novo) || 0);
}

/**
 * Liga o campo #outras_despesas e o link #btn_composicao_despesas da tela.
 * @param {{ aoMudar: (valor: number) => void }} opcoes chamado quando o valor muda (refazer o total e as parcelas)
 */
export function iniciarOutrasDespesas(opcoes = {}) {
    aoMudar = typeof opcoes.aoMudar === "function" ? opcoes.aoMudar : () => {};
    const $campo = $("#outras_despesas");
    $campo.off(".outras")
        .on("input.outras", () => {
            if (composicao) return;
            const n = lerNumero($campo.val());
            if (Number.isFinite(n) && n >= 0) { valor = n; aoMudar(valorOutrasDespesas()); }
        })
        .on("blur.outras", () => {
            if (composicao) return;
            const n = lerNumero($campo.val());
            if (!Number.isFinite(n) || n < 0) toastr.warning("Outras despesas: informe um valor válido, sem negativo.");
            mudar(Number.isFinite(n) && n >= 0 ? n : valor);
        });
    $(document).off("click.outras", "#btn_composicao_despesas").on("click.outras", "#btn_composicao_despesas", (e) => {
        e.preventDefault();
        abrirEscolha();
    });
    desenharCampo();
}

function linhaDespesa(d, marcada) {
    return `<tr data-codigo="${escapar(d.codigo)}">
        <td class="align-middle"><label class="d-flex align-items-start mb-0 font-weight-normal">
            <input type="checkbox" class="cd-marcar mr-2 mt-1 flex-shrink-0" ${marcada ? "checked" : ""}>
            <span><span class="grid-titulo d-block">${escapar(d.descricao)}</span>${d.situacao === "I" ? '<span class="grid-subtitulo">Despesa inativa</span>' : ""}</span>
        </label></td>
        <td class="align-middle">${TIPOS[d.tipo] || TIPOS.O}</td>
        <td class="align-middle" style="min-width:6.5rem"><input type="text" class="form-control form-control-sm text-right cd-valor" inputmode="decimal" autocomplete="off"
            aria-label="Valor de ${escapar(d.descricao)}" value="${marcada ? formatar(marcada.valor) : ""}" placeholder="0,00"></td>
    </tr>`;
}

/** Janela da composição: despesas ativas, marcar e informar o valor, subtotais por tipo; Aplicar trava o campo. */
async function abrirEscolha() {
    const $m = janela("Composição de outras despesas", "Marque as despesas da nota e informe o valor de cada uma", "modal-lg");
    let despesas;
    try {
        const r = await consultar("/composicao_despesa?situacao=A&limit=-1");
        despesas = (r && r.data) || [];
    } catch (r) { falhou($m, r); return; }
    if (!despesas.length) {
        $m.find(".modal-body").html(`<div class="alert alert-info mb-0">Nenhuma despesa ativa cadastrada. Cadastre as despesas em
            <a href="${escapar(window.base_url || "")}/general/other_expenses" target="_blank" rel="noopener">Vendas › Cadastros › Composição de outras despesas</a>
            e abra esta janela de novo, ou digite o valor direto no campo Outras despesas.</div>`);
        return;
    }
    const atuais = new Map((composicao || []).map((d) => [String(d.codigo), d]));
    // Despesa da composição atual que deixou de vir (inativada no meio): continua na lista para poder desmarcar
    const extras = (composicao || []).filter((d) => !despesas.some((x) => String(x.codigo) === String(d.codigo)));
    const lista = [...despesas, ...extras];
    $m.find(".modal-body").html(`
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Despesa</th><th>Tipo</th><th class="text-right">Valor (R$)</th></tr></thead>
            <tbody>${lista.map((d) => linhaDespesa(d, atuais.get(String(d.codigo)))).join("")}</tbody>
        </table></div>
        <table class="table table-sm mt-3 mb-0"><tbody>
            <tr><th class="font-weight-normal">Aduaneiras (repartidas entre os itens como despesa aduaneira)</th><td class="text-right grid-numero" id="cd_aduaneira"></td></tr>
            <tr><th class="font-weight-normal">IOF</th><td class="text-right grid-numero" id="cd_iof"></td></tr>
            <tr><th class="font-weight-normal">Outras</th><td class="text-right grid-numero" id="cd_outra"></td></tr>
            <tr><th>Total de outras despesas</th><td class="text-right grid-numero font-weight-bold" id="cd_total"></td></tr>
        </tbody></table>
        <div class="ajuda mt-2">O total vai para o campo Outras despesas da nota e é repartido entre os itens pelo valor de cada um ao salvar.</div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="cd_aplicar"><i class="fas fa-check mr-1"></i>Aplicar</button>`);

    const porCodigo = new Map(lista.map((d) => [String(d.codigo), d]));
    const marcadas = () => $m.find("tbody tr[data-codigo]").toArray().filter((tr) => $(tr).find(".cd-marcar").is(":checked"))
        .map((tr) => ({ ...porCodigo.get(String($(tr).data("codigo"))), valor: lerNumero($(tr).find(".cd-valor").val()), $tr: $(tr) }));
    const somar = () => {
        const t = { A: 0, I: 0, O: 0 };
        marcadas().forEach((d) => { if (Number.isFinite(d.valor) && d.valor > 0) t[TIPOS[d.tipo] ? d.tipo : "O"] += centavos(d.valor); });
        $m.find("#cd_aduaneira").text(moeda(t.A / 100));
        $m.find("#cd_iof").text(moeda(t.I / 100));
        $m.find("#cd_outra").text(moeda(t.O / 100));
        $m.find("#cd_total").text(moeda((t.A + t.I + t.O) / 100));
    };
    $m.on("change", ".cd-marcar", function () {
        const $v = $(this).closest("tr").find(".cd-valor");
        if ($(this).is(":checked")) $v.trigger("focus"); else $v.val("");
        somar();
    });
    $m.on("input", ".cd-valor", function () {
        $(this).closest("tr").find(".cd-marcar").prop("checked", String($(this).val()).trim() !== "");
        somar();
    });
    $m.on("blur", ".cd-valor", function () {
        const n = lerNumero($(this).val());
        if (String($(this).val()).trim() !== "" && Number.isFinite(n)) $(this).val(formatar(n));
    });
    setTimeout(() => $m.find(".cd-valor").first().trigger("focus"), 400);
    $m.find("#cd_aplicar").on("click", () => {
        const escolhidas = marcadas();
        if (!escolhidas.length) {
            Swal.fire({ icon: "warning", title: "Nenhuma despesa marcada", text: "Marque ao menos uma despesa e informe o valor, ou use Cancelar." });
            return;
        }
        const problemas = escolhidas.filter((d) => !Number.isFinite(d.valor) || d.valor < 0).map((d) => d.descricao);
        if (problemas.length) {
            Swal.fire({ icon: "warning", title: "Confira os valores", html: `Informe um valor válido, sem negativo, para:<ul class="text-left mt-2 mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
            escolhidas.find((d) => !Number.isFinite(d.valor) || d.valor < 0).$tr.find(".cd-valor").trigger("focus");
            return;
        }
        // Como a gravação: despesa marcada com zero não entra na composição
        const comValor = escolhidas.filter((d) => centavos(d.valor) > 0);
        if (!comValor.length) {
            Swal.fire({ icon: "warning", title: "Informe os valores", text: "As despesas marcadas estão com valor zero. Informe o valor de cada uma, ou use Cancelar." });
            return;
        }
        composicao = comValor.map(({ codigo, descricao, tipo, valor: v }) => ({ codigo, descricao, tipo, valor: centavos(v) / 100 }));
        $m.modal("hide");
        mudar(composicao.reduce((s, d) => s + centavos(d.valor), 0) / 100);
    });
    somar();
}
