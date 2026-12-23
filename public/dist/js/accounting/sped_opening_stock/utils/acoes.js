import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, escapar, moeda, qtd } from "../../../helpers/acoes_registro.js";
import { lerNumero, formatarNumero } from "../../../general/products/form/numeros.js";
import { blocoHistorico } from "../../../helpers/historico.js";

/*
 * Ações do estoque de abertura da CBS: calcular, conferir (um, vários ou todos os filtrados), somar devoluções, fechar e
 * reabrir. A API confere a permissão (383.01) e as regras, e devolve o motivo quando não dá.
 */

export const API = "/contabil_sped_estoque_abertura";
const COR = "#375265";
const inteiro = (v) => (Number(v) || 0).toLocaleString("pt-BR");
export const contar = (q, um, varios) => `${inteiro(q)} ${Number(q) === 1 ? um : varios}`;
export const mesBr = (m) => String(m || "").slice(0, 7).split("-").reverse().join("/");

const SELOS = { CONFERIR: "warning", SUGERIDO: "info", CONFERIDO: "success" };
export const seloSituacao = (r) => `<span class="badge badge-${SELOS[r.situacao] || "secondary"}">${escapar(r.situacao_nome)}</span>`;

/** Envia e avisa; devolve os dados ou null quando a API recusou (o aviso já apareceu). */
async function enviar(metodo, rota, corpo, falha) {
    const r = await api_requisicao(metodo, `${API}${rota}`, corpo);
    if (!r.ok) { await avisarErroApi(r, falha); return null; }
    toastr["success"](escapar((r.dados && r.dados.message) || "Pronto."));
    return r.dados || {};
}

/** Janela com formulário: grava com `gravar($m)`, que devolve os dados ou null (a janela continua aberta). */
function formulario({ titulo, subtitulo, corpo, botao, tamanho = "", gravar, concluir }) {
    const $m = janela(titulo, subtitulo, tamanho);
    $m.find(".modal-body").html(corpo);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>${botao ? `<button type="button" class="btn btn-primary" data-gravar>${botao}</button>` : ""}`);
    $m.on("click", "[data-gravar]", async function () {
        const $b = $(this).prop("disabled", true);
        const r = await gravar($m);
        $b.prop("disabled", false);
        if (!r) return;
        $m.modal("hide");
        concluir(r);
    });
    return $m;
}

/* ------------------------------------------------------------------ cálculo e situação */

const REGIME_AJUDA = {
    CUMULATIVO: "Lucro presumido: quase todo o estoque comprado com tributação dá crédito.",
    NAO_CUMULATIVO: "Lucro real: a compra comum já deu crédito de PIS e COFINS. Só entram os produtos com ST ou monofásicos.",
    MISTO: "Parte da receita em cada regime: além dos produtos com ST ou monofásicos, você escolhe item a item o que é do regime cumulativo.",
};

export function abrirCalcular({ opcoes, concluir }) {
    const { estoque } = opcoes;
    const atual = (estoque && estoque.regime) || opcoes.regime_sugerido;
    const falta = opcoes.sem_inventario || [];
    const $m = formulario({
        titulo: estoque ? "Calcular de novo" : "Calcular o estoque de abertura", subtitulo: "Do inventário encerrado de 31/12/2026 e das notas de compra", botao: falta.length ? "" : "Calcular",
        corpo: falta.length
            ? `<div class="alert alert-warning mb-0">Falta o inventário encerrado com a data final de 31/12/2026 em:<ul class="mb-2 mt-1">${falta.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>Sem ele não há crédito. Faça e encerre em Contábil e Escrita &gt; Inventários.</div>`
            : `<div class="form-group"><label for="calculo_regime" class="obrigatorio">Regime do PIS e da COFINS em 31/12/2026</label>
                <select id="calculo_regime" class="form-control">${opcoes.regimes.map((r) => `<option value="${r.valor}"${r.valor === atual ? " selected" : ""}>${escapar(r.texto)}</option>`).join("")}</select>
                <div class="ajuda" id="calculo_ajuda"></div></div>
               ${estoque ? '<p class="mb-0" id="calculo_aviso"></p>' : ""}`,
        gravar: ($j) => enviar("POST", "/calcular", { filial: opcoes.filial, regime: $j.find("#calculo_regime").val() }, "Não foi possível calcular"),
        concluir,
    });
    const ajustar = () => {
        const regime = $m.find("#calculo_regime").val();
        $m.find("#calculo_ajuda").text(REGIME_AJUDA[regime] || "");
        $m.find("#calculo_aviso").text(estoque && regime !== estoque.regime ? "Com outro regime, a conferência já feita é descartada." : "O que você já conferiu continua, menos nos itens em que a quantidade ou o custo mudou. Se já somou as devoluções, some de novo depois.").toggleClass("text-danger", !!estoque && regime !== estoque.regime);
    };
    $m.on("change", "#calculo_regime", ajustar);
    ajustar();
}

export function abrirDevolucoes({ opcoes, concluir }) {
    formulario({
        titulo: "Somar devoluções", subtitulo: "O que voltou ao fornecedor depois de 31/12/2026 perde o crédito", botao: "Somar",
        corpo: `<div class="form-group mb-0"><label for="devolucoes_ate" class="obrigatorio">Devoluções de 01/01/2027 até</label>
            <input type="date" id="devolucoes_ate" class="form-control" min="2027-01-01" max="2027-06-30" value="${ultimoDia((opcoes.estoque && opcoes.estoque.competencia) || "2027-03-01")}">
            <div class="ajuda">Conta só a devolução que aponta para uma das notas de compra deste estoque. Pode repetir: a conta é refeita inteira.</div></div>`,
        gravar: ($m) => enviar("POST", "/devolucoes", { filial: opcoes.filial, ate: $m.find("#devolucoes_ate").val() }, "Não foi possível somar as devoluções"),
        concluir,
    });
}
const ultimoDia = (mes) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10); };

export function abrirFechar({ opcoes, concluir }) {
    const { resumo, competencia } = opcoes.estoque;
    const corpo = resumo.conferir
        ? `<div class="alert alert-warning mb-0">Ainda há ${contar(resumo.conferir, "item", "itens")} para conferir. Use o filtro "Para conferir" e feche depois.</div>`
        : `<p>Crédito de <b>${moeda(resumo.credito)}</b>, em 12 parcelas de ${moeda(resumo.credito_mensal)}. Depois de fechar, nada muda até você reabrir.</p>
            <p>${resumo.valor_devolvido ? `Devoluções ao fornecedor já descontadas: ${moeda(resumo.valor_devolvido)}.` : "Nenhuma devolução ao fornecedor foi descontada. Se houve alguma, use Somar devoluções antes de fechar."}</p>
            <div class="form-group mb-0"><label for="fechar_mes" class="obrigatorio">Mês do arquivo com o estoque de abertura</label>
            <select id="fechar_mes" class="form-control">${opcoes.meses.map((m) => `<option value="${m.valor}"${m.valor === String(competencia).slice(0, 7) ? " selected" : ""}>${m.texto}</option>`).join("")}</select>
            <div class="ajuda">De janeiro a junho de 2027. Confirme o mês com o seu contador.</div></div>`;
    formulario({
        titulo: "Fechar o estoque de abertura", subtitulo: "", botao: resumo.conferir ? "" : "Fechar", corpo,
        gravar: ($m) => enviar("PUT", "/fechar", { filial: opcoes.filial, competencia: $m.find("#fechar_mes").val() }, "Não foi possível fechar"), concluir,
    });
}

export async function reabrir({ opcoes, concluir }) {
    const d = await Swal.fire({ icon: "warning", title: "Reabrir o estoque de abertura?", text: "Os itens voltam a poder ser mudados. Feche de novo quando terminar.", showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: COR });
    if (!d.isConfirmed) return;
    const r = await enviar("PUT", "/reabrir", { filial: opcoes.filial }, "Não foi possível reabrir");
    if (r) concluir(r);
}

export function abrirHistorico({ opcoes }) {
    const $m = janela("Histórico de alterações", "Cálculos, conferências, devoluções, fechamento e reabertura");
    $m.find(".modal-body").html(blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "sped_contrib_estoque", registro_id: opcoes.estoque.id } }));
    $m.one("shown.bs.modal", () => $m.find(".collapse").collapse("show"));
}
export const temHistorico = () => !!document.getElementById("modelo_historico_registro");

/* ------------------------------------------------------------------ conferência */

const campo = (id, rotulo, html, ajuda = "", coluna = "col-12") => `<div class="form-group ${coluna}" data-campo="${id}"><label for="${id}">${rotulo}</label>${html}${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}</div>`;
const lista = (id, itens, atual, vazio) => `<select id="${id}" class="form-control">${vazio ? `<option value="">${vazio}</option>` : ""}${itens.map((i) => `<option value="${escapar(i.valor)}"${i.valor === atual ? " selected" : ""}>${escapar(i.texto)}</option>`).join("")}</select>`;
const numero = (id, v, casas = 2) => `<input type="text" inputmode="decimal" autocomplete="off" id="${id}" class="form-control text-right" value="${v === null || v === undefined || v === "" ? "" : formatarNumero(v, casas, 2)}">`;
const lido = ($m, id) => { const v = String($m.find(`#${id}`).val() ?? "").trim(); return v === "" ? "" : lerNumero(v); };
const descricoesDe = (opcoes, importado) => ((opcoes.regimes.find((r) => r.valor === opcoes.estoque.regime) || {}).descricoes || []).filter((d) => importado === null || d.importado === importado);

/** Conferência de um item, com os valores dele. */
export function conferirItem({ opcoes, item, concluir }) {
    const importado = item.origem_compra === "IMPORTACAO";
    const acabado = Number(item.tipo_produto) === 7;
    const sem = item.valor_base > 0 ? (item.valor_sem_direito > 0 ? "PARTE" : "S") : item.valor_estoque > item.valor_sem_direito ? "S" : "N";
    const $m = formulario({
        titulo: "Conferir item", subtitulo: `${escapar(item.produto_nome)} · ${qtd(item.quantidade)} em estoque · empresa ${escapar(item.filial)}`, botao: "Confirmar", tamanho: "modal-lg",
        corpo: `${item.motivo_nome ? `<div class="alert alert-light border py-2">${moeda(item.valor_sem_direito)} sem direito: ${escapar(item.motivo_nome)}</div>` : ""}
            <div class="form-row">
            ${acabado ? campo("custo_insumos", "Matéria-prima e embalagem, por unidade", numero("custo_insumos", item.custo_insumos, 7), `Só esse custo dá crédito no produto acabado. Custo no inventário: ${moeda(item.custo)}.`, "col-12 col-md-6") : ""}
            ${campo("com_direito", "Tem direito ao crédito?", lista("com_direito", [{ valor: "S", texto: "Sim, no valor todo" }, { valor: "PARTE", texto: "Só uma parte" }, { valor: "N", texto: "Não" }], sem), `Valor do estoque: <b id="valor_estoque">${moeda(item.valor_estoque)}</b>`, "col-12 col-md-6")}
            ${campo("valor_sem_direito", "Valor sem direito", numero("valor_sem_direito", item.valor_sem_direito), "", "col-12 col-md-6")}
            ${campo("motivo", "Motivo", lista("motivo", opcoes.motivos, item.motivo, "Escolha"), "", "col-12 col-md-6")}
            ${campo("descricao_estoque", "Descrição do estoque no arquivo", lista("descricao_estoque", descricoesDe(opcoes, importado), item.descricao_estoque, "Fora do arquivo"), "", "col-12 col-md-6")}
            ${importado ? `${campo("valor_pis", "PIS pago na importação", numero("valor_pis", item.valor_pis), "Só da quantidade em estoque", "col-6 col-md-3")}${campo("aliquota_pis", "Alíquota do PIS (%)", numero("aliquota_pis", item.aliquota_pis, 4), "", "col-6 col-md-3")}
                ${campo("valor_cofins", "COFINS paga", numero("valor_cofins", item.valor_cofins), "Sem o adicional", "col-6 col-md-3")}${campo("aliquota_cofins", "Alíquota da COFINS (%)", numero("aliquota_cofins", item.aliquota_cofins, 4), "", "col-6 col-md-3")}` : ""}
            ${campo("observacao", "Observação", `<input type="text" id="observacao" class="form-control" maxlength="255" autocomplete="off" value="${escapar(item.observacao || "")}">`, "Fica guardada na memória de cálculo")}
            </div>`,
        gravar: async ($j) => {
            const direito = $j.find("#com_direito").val();
            const mudanca = { com_direito: direito === "N" ? "N" : "S", descricao_estoque: $j.find("#descricao_estoque").val(), motivo: direito === "S" ? "" : $j.find("#motivo").val(), observacao: $j.find("#observacao").val().trim() };
            if (direito === "PARTE") mudanca.valor_sem_direito = lido($j, "valor_sem_direito");
            if (acabado) mudanca.custo_insumos = lido($j, "custo_insumos");
            if (importado && direito !== "N") ["valor_pis", "aliquota_pis", "valor_cofins", "aliquota_cofins"].forEach((c) => { mudanca[c] = lido($j, c); });
            const faltas = [direito === "PARTE" && !(mudanca.valor_sem_direito > 0) && ["valor_sem_direito", "o valor sem direito"], direito !== "S" && !mudanca.motivo && ["motivo", "o motivo"], direito !== "N" && !mudanca.descricao_estoque && ["descricao_estoque", "a descrição do estoque"]].filter(Boolean);
            $j.find(".is-invalid").removeClass("is-invalid");
            if (faltas.length) {
                faltas.forEach(([id]) => $j.find(`#${id}`).addClass("is-invalid"));
                $j.find(`#${faltas[0][0]}`).trigger("focus");
                toastr["warning"](`Informe ${faltas.map((f) => f[1]).join(", ")}.`);
                return null;
            }
            return enviar("PUT", "/conferir", { filial: opcoes.filial, codigos: [item.codigo], mudanca }, "Não foi possível conferir o item");
        },
        concluir,
    });
    const ajustar = () => {
        const direito = $m.find("#com_direito").val();
        $m.find("[data-campo=valor_sem_direito]").toggleClass("d-none", direito !== "PARTE");
        $m.find("[data-campo=motivo]").toggleClass("d-none", direito === "S");
        $m.find("[data-campo^=valor_pis], [data-campo^=valor_cofins], [data-campo^=aliquota_]").toggleClass("d-none", direito === "N");
        const insumos = acabado ? lido($m, "custo_insumos") : 0;
        $m.find("#valor_estoque").text(moeda(insumos > 0 ? Math.round(item.quantidade * insumos * 100) / 100 : item.valor_inventario));
    };
    $m.on("change", "#com_direito", ajustar).on("input", "#custo_insumos", ajustar);
    ajustar();
}

/** Conferência de vários de uma vez: `alvo` = { codigos } ou { filtros }; `quantidade` só para o texto. */
export function conferirVarios({ opcoes, alvo, quantidade, concluir }) {
    const $m = formulario({
        titulo: `Conferir ${contar(quantidade, "item", "itens")}`, subtitulo: alvo.filtros ? "Todos os itens dos filtros atuais" : "Os itens selecionados na lista", botao: "Confirmar",
        corpo: `${campo("com_direito", "O que fazer", lista("com_direito", [{ valor: "", texto: "Aceitar a sugestão de cada item" }, { valor: "S", texto: "Dar direito ao crédito no valor todo" }, { valor: "N", texto: "Deixar todos sem direito" }], ""))}
            ${campo("descricao_estoque", "Descrição do estoque no arquivo", lista("descricao_estoque", descricoesDe(opcoes, null), "", "Manter a de cada item"))}
            ${campo("motivo", "Motivo", lista("motivo", opcoes.motivos, "", "Escolha"))}
            ${campo("observacao", "Observação", '<input type="text" id="observacao" class="form-control" maxlength="255" autocomplete="off">', "Com a nota, o parecer ou quem decidiu. Vazia, mantém a de cada item.")}
            <p class="small text-muted mb-0">Confere todos ou nenhum: se algum item não puder ser conferido assim, nada muda e o motivo aparece.</p>`,
        gravar: ($j) => {
            const direito = $j.find("#com_direito").val();
            const mudanca = {};
            if (direito) mudanca.com_direito = direito;
            if (direito === "S" && $j.find("#descricao_estoque").val()) mudanca.descricao_estoque = $j.find("#descricao_estoque").val();
            if (direito === "N") mudanca.motivo = $j.find("#motivo").val();
            if ($j.find("#observacao").val().trim()) mudanca.observacao = $j.find("#observacao").val().trim();
            $j.find("#motivo").toggleClass("is-invalid", direito === "N" && !mudanca.motivo);
            if (direito === "N" && !mudanca.motivo) { toastr["warning"]("Informe o motivo."); return null; }
            return enviar("PUT", "/conferir", { filial: opcoes.filial, ...alvo, mudanca }, "Não foi possível conferir");
        },
        concluir,
    });
    const ajustar = () => {
        const direito = $m.find("#com_direito").val();
        $m.find("[data-campo=descricao_estoque]").toggleClass("d-none", direito !== "S");
        $m.find("[data-campo=motivo]").toggleClass("d-none", direito !== "N");
    };
    $m.on("change", "#com_direito", ajustar);
    ajustar();
}

/* ------------------------------------------------------------------ menu do item */

export function itensMenu(r, fechado) {
    const travado = { indisponivel: fechado ? "O estoque de abertura está fechado. Reabra para mudar." : "" };
    return montarItens([
        ["Conferência", [
            ["conferir", "fa-check", "Conferir ou mudar", travado],
            ["aceitar", "fa-check-double", "Aceitar a sugestão", { indisponivel: travado.indisponivel || (r.situacao === "CONFERIDO" ? "O item já foi conferido." : "") }],
        ]],
        ["Produto", [["cadastro", "fa-box", "Abrir o cadastro do produto"]]],
    ], { atributo: "acao-estoque-abertura", codigo: r.codigo });
}

export async function aceitar({ opcoes, item, concluir }) {
    const r = await enviar("PUT", "/conferir", { filial: opcoes.filial, codigos: [item.codigo], mudanca: {} }, "Não foi possível conferir o item");
    if (r) concluir(r);
}
