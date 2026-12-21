import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, qtd, base, itensMenu as montarItens, janela, consultar, falhou, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { abrirCaracteristicaXkey, marcarItemMenu as marcarXkey } from "../../../helpers/xkeymarketplace_catalogo.js";

/*
 * Menu "Mais ações" da característica de grade (linha da listagem e tela do registro). Sem a permissão o item aparece e
 * o clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Grades que usam esta característica   300.01  abre Cadastros > Produtos > Grades filtrada (filtro avançado "Característica")
 *   Variações com valor fora da lista     057.01  janela com as variações cujo valor não existe na lista da característica,
 *                                                  por texto e grade; "Substituir" (057.03) troca o texto antigo por um valor
 *                                                  da lista em todas as variações e refaz a descrição dos produtos
 *   MaestriaTech Marketplace                      1014/315  campo da variação e código de cada valor na loja por empresa
 *                                                  (helpers/xkeymarketplace_catalogo.js); só com a integração ligada
 * As demais integrações (MKX, XPlug) ficam fora desta etapa.
 */

const caracs = new Map();
export function lembrar(c) {
    if (!c || c.codigo === undefined) return;
    caracs.set(String(c.codigo), { ...(caracs.get(String(c.codigo)) || {}), ...c });
}

const GRUPOS = [
    ["Consultar", [
        ["grades", "fa-boxes", "Grades que usam esta característica"],
        ["fora_lista", "fa-exclamation-triangle", "Variações com valor fora da lista"],
    ]],
    ["Integrações", [
        ["xkeymarketplace", "fa-store", "MaestriaTech Marketplace"],
    ]],
];

export function itensMenu(c) {
    lembrar({ codigo: c.codigo, descricao: c.descricao });
    return marcarXkey(montarItens(GRUPOS, { atributo: "acao-carac", codigo: c.codigo }));
}

const titulo = (c) => `Cód. ${escapar(c.codigo)}${c.descricao ? ` · ${escapar(c.descricao)}` : ""}`;

function grades(c) {
    // Todas as grades (ativas e inativas) que variam por esta característica
    abrirTelaFiltrada({
        chave: "grades",
        rota: "general/grades",
        condicao: condicaoEm("caracteristica", c.codigo, c.descricao || `Característica ${c.codigo}`),
        filtros: { texto: "", grupo: "", marca: "", ativo: "" },
    });
}

function cartaoGrupo(g, i, valores) {
    const linkGrade = (x) => `<a href="${base()}/general/grades/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">${escapar(x.codigo)} - ${escapar(x.descricao)}</a> <span class="text-muted">(${qtd(x.qtd)})</span>`;
    const grades = g.grades.slice(0, 30).map(linkGrade).join(" · ") + (g.grades.length > 30 ? ` <span class="text-muted">e mais ${g.grades.length - 30}</span>` : "");
    const resumo = `${qtd(g.qtd)} variaç${g.qtd === 1 ? "ão" : "ões"} em ${g.grades.length} grade${g.grades.length === 1 ? "" : "s"}`;
    const troca = g.vazio
        ? '<p class="ajuda mb-0">Variações sem valor: abra cada grade (links acima) e escolha o valor da variação.</p>'
        : `<div class="d-flex flex-wrap align-items-end mt-2" style="gap:.5rem">
                <div class="form-group mb-0 flex-grow-1" style="min-width:200px">
                    <label for="fl_para_${i}" class="small mb-1">Trocar por</label>
                    <select id="fl_para_${i}" class="form-control form-control-sm fl-para">
                        <option value="">Escolha o valor da lista</option>
                        ${valores.map((v) => `<option value="${escapar(v.valor)}">${escapar(v.valor)}</option>`).join("")}
                    </select>
                </div>
                <button type="button" class="btn btn-sm btn-primary${avisoPermissao("substituir") ? "" : " fl-substituir"}" data-indice="${i}"${avisoPermissao("substituir") ? ` data-sem-permissao="${escapar(avisoPermissao("substituir"))}"` : ""}><i class="fas fa-exchange-alt mr-1"></i>Substituir</button>
            </div>`;
    return `
        <div class="border rounded p-2 mb-2 fl-grupo">
            <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                <div class="grid-titulo">${g.vazio ? '<span class="text-muted">(sem valor)</span>' : escapar(g.valor)}</div>
                <span class="badge badge-warning">${resumo}</span>
            </div>
            <div class="small mt-1">${grades}</div>
            ${troca}
        </div>`;
}

async function foraDaLista(c) {
    const $m = janela("Variações com valor fora da lista", `${titulo(c)} · valores que as variações usam e que não estão na lista`, "modal-lg");
    const carregar = async () => {
        let d;
        try { d = await consultar(`/carac_grade/${encodeURIComponent(c.codigo)}/fora_da_lista`); } catch (r) { return falhou($m, r); }
        if (!d.data.length) {
            $m.find(".modal-body").html('<div class="alert alert-success mb-0"><i class="fas fa-check mr-1"></i>Todas as variações usam valores da lista desta característica.</div>');
            return;
        }
        $m.find(".modal-body").html(`
            <div class="tela-resumo mb-2">${qtd(d.total)} variaç${d.total === 1 ? "ão" : "ões"} com ${d.data.length} valor${d.data.length === 1 ? "" : "es"} fora da lista</div>
            <p class="ajuda">Acontece quando um valor foi renomeado ou excluído no SAX desktop e as variações ficaram com o texto antigo. Escolha o valor da lista que substitui o texto antigo: todas as variações com ele passam a usar o valor escolhido e a descrição dos produtos é refeita pelo modelo da grade.</p>
            ${d.data.map((g, i) => cartaoGrupo(g, i, d.valores)).join("")}`);
        $m.off("click.fl").on("click.fl", ".fl-substituir", async function () {
            const g = d.data[Number($(this).data("indice"))];
            const para = $(this).closest(".fl-grupo").find(".fl-para").val();
            if (!para) {
                $(this).closest(".fl-grupo").find(".fl-para").addClass("is-invalid").trigger("focus");
                return;
            }
            const ok = await Swal.fire({
                icon: "question", title: "Substituir o valor?",
                html: `Trocar <b>${escapar(g.valor)}</b> por <b>${escapar(para)}</b> em ${qtd(g.qtd)} variaç${g.qtd === 1 ? "ão" : "ões"} de ${g.grades.length} grade${g.grades.length === 1 ? "" : "s"}? A descrição dos produtos é refeita pelo modelo da grade.`,
                showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
            });
            if (!ok.isConfirmed) return;
            const $botao = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", `/carac_grade/${encodeURIComponent(c.codigo)}/substituir`, { de: g.valor, para });
            $botao.prop("disabled", false);
            if (!r.ok) return avisarErroApi(r, "Não foi possível substituir");
            toastr["success"](r.mensagem || "Valor substituído.", "Sucesso");
            (r.dados && r.dados.avisos || []).forEach((a) => toastr["warning"](a));
            carregar();
        });
    };
    carregar();
}

export function ligarAcoesCaracteristica() {
    $(document).on("click", "[data-acao-carac]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-carac");
        const c = caracs.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao === "grades") grades(c);
        if (acao === "fora_lista") foraDaLista(c);
        if (acao === "xkeymarketplace") abrirCaracteristicaXkey(c.codigo, c.descricao);
    });
}
