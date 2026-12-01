import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" do contrato de locação (linha da listagem e prévia), com as ações do menu de contexto da consulta
 * do desktop (u_consultalocacoes.pas) escolhidas para a fase 1 (13/11/2026):
 *   - Consultar: parcelas e descontos, décimo terceiro, histórico de reajustes e histórico de observações (449.09);
 *   - Ações: alterar parcelas (449.03, tela realty/leases/parcels), registrar observação (449.08), duplicar o contrato (449.07 + 449.02), ativar/desativar e cancelar (449.06).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 * Res Sperata, contabilidade personalizada e limpar aprovação ficam no desktop nesta fase.
 */

const contratos = new Map();
let aoMudar = null;
const SITUACAO_PARCELA = { A: ["warning", "Aberta"], P: ["info", "Prévia"], F: ["success", "Faturada"], C: ["secondary", "Cancelada"] };
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const dataValida = (d) => (d && String(d).slice(0, 4) > "1900" ? d : "");
const hojeIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** O que fazer depois de mudar um contrato (recarregar a grid e a prévia). */
export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    contratos.set(String(r.codigo), { ...(contratos.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    const acoes = [];
    if (r.situacao !== "C") acoes.push(["alterar_parcelas", "fa-edit", "Alterar parcelas"]);
    acoes.push(["observacao", "fa-comment-medical", "Registrar observação"]);
    if (r.situacao !== "C") acoes.push(["duplicar", "fa-copy", "Duplicar o contrato"]);
    if (r.situacao === "I") acoes.push(["ativar", "fa-toggle-on", "Ativar a locação"]);
    if (r.situacao === "A") acoes.push(["desativar", "fa-toggle-off", "Desativar a locação"]);
    if (r.situacao !== "C") acoes.push(["cancelar", "fa-ban", "Cancelar a locação"]);
    return montarItens([
        ["Consultar", [
            ["parcelas", "fa-list-ol", "Parcelas e descontos"],
            ["decimos", "fa-gift", "Décimo terceiro"],
            ["reajustes", "fa-chart-line", "Histórico de reajustes"],
            ["observacoes", "fa-comments", "Histórico de observações"],
        ]],
        ["Ações", acoes],
    ], { atributo: "acao-locacao", codigo: r.codigo });
}

const titulo = (r) => `Contrato ${escapar(r.codigo)}${r.locatario_nome ? ` · ${escapar(r.locatario_nome)}` : ""}`;
const seloParcela = (s) => { const [cor, texto] = SITUACAO_PARCELA[s] || ["light", s || "—"]; return `<span class="badge badge-${cor}">${texto}</span>`; };

/** Parcelas do contrato (tabela usada na janela e no formulário). */
export function tabelaParcelas(parcelas) {
    const linhas = parcelas.map((p) => `<tr>
        <td class="grid-numero">${escapar(p.parcela)}</td>
        <td>${escapar(p.imovel_nome || `Imóvel ${p.imovel}`)}</td>
        <td class="text-nowrap">${[dataBr(p.inicio), dataBr(p.fim)].filter(Boolean).join(" a ")}</td>
        <td class="text-nowrap">${dataBr(p.vencimento)}${p.alterou_vencimento === "S" ? ' <i class="fas fa-pen text-muted" title="Vencimento alterado à mão"></i>' : ""}</td>
        <td class="text-right grid-numero">${moeda(p.valor_bruto)}</td>
        <td class="text-right grid-numero ${Number(p.valor_desconto) ? "text-danger" : ""}">${Number(p.valor_desconto) ? `− ${moeda(p.valor_desconto)}` : "—"}</td>
        <td class="text-right grid-numero"><b>${moeda(p.valor)}</b></td>
        <td>${seloParcela(p.situacao)}</td></tr>`);
    return tabela([["Parc."], ["Imóvel"], ["Período"], ["Vencimento"], ["Bruto", 1], ["Desconto", 1], ["Valor", 1], ["Situação"]], linhas, "Nenhuma parcela neste contrato.");
}

/** Descontos concedidos. */
export function tabelaDescontos(descontos) {
    const linhas = descontos.map((d) => `<tr>
        <td>${escapar(d.imovel_nome || `Imóvel ${d.imovel}`)}</td>
        <td class="text-nowrap">${[dataBr(d.vigencia_inicial), dataBr(d.vigencia_final)].filter(Boolean).join(" a ")}</td>
        <td class="text-right grid-numero">${Number(d.valor_desconto) ? moeda(d.valor_desconto) : `${Number(d.perc_desconto || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}</td></tr>`);
    return tabela([["Imóvel"], ["Vigência do desconto"], ["Desconto mensal", 1]], linhas, "Nenhum desconto neste contrato.");
}

/** Décimos (13º) do contrato. */
export function tabelaDecimos(decimos) {
    const linhas = decimos.map((d) => `<tr>
        <td class="grid-numero">${escapar(d.parcela)}</td>
        <td>${escapar(d.imovel_nome || `Imóvel ${d.imovel}`)}</td>
        <td class="text-nowrap">${[dataBr(d.inicio), dataBr(d.fim)].filter(Boolean).join(" a ")}</td>
        <td class="text-nowrap">${dataBr(d.vencimento)}</td>
        <td class="text-right grid-numero">${moeda(d.valor)}</td>
        <td>${seloParcela(d.situacao)}</td></tr>`);
    return tabela([["Parc."], ["Imóvel"], ["Período"], ["Vencimento"], ["Valor", 1], ["Situação"]], linhas, "Nenhum 13º neste contrato.");
}

/** Histórico de observações (locacao_auditoria). */
export function tabelaObservacoes(itens) {
    const linhas = itens.map((x) => `<tr><td class="text-nowrap">${dataBr(x.data) || "—"} ${escapar(x.hora || "")}</td><td style="white-space:pre-line">${escapar(x.mensagem || x.observacao || "")}</td>
        <td>${escapar(x.usuario_nome || (x.usuario ? `Usuário ${x.usuario}` : ""))}</td><td>${escapar(x.tipo || "")}</td></tr>`);
    return tabela([["Data"], ["Observação"], ["Usuário"], ["Tipo"]], linhas, "Nenhuma observação neste contrato.");
}

async function parcelas(r) {
    const $m = janela("Parcelas e descontos", `${titulo(r)} · parcelas do aluguel e descontos concedidos`, "modal-xl");
    try {
        const d = await consultar(`/locacao/${encodeURIComponent(r.codigo)}/parcelas`);
        const descontos = (d && Array.isArray(d.descontos)) ? d.descontos : [];
        $m.find(".modal-body").html(`${tabelaParcelas(lista(d))}<h6 class="mt-3">Descontos concedidos</h6>${tabelaDescontos(descontos)}`);
        if (r.situacao !== "C") {
            $m.find(".modal-footer").prepend(`<a ${linkPermitido(`${base()}/realty/leases/parcels/${encodeURIComponent(r.codigo)}`, "alterar_parcelas")} class="btn btn-primary mr-auto"><i class="fas fa-edit mr-1"></i> Alterar parcelas</a>`);
        }
    } catch (erro) { falhou($m, erro); }
}

async function decimos(r) {
    const $m = janela("Décimo terceiro", `${titulo(r)} · parcela extra do aluguel cobrada em janeiro`, "modal-lg");
    try { $m.find(".modal-body").html(tabelaDecimos(lista(await consultar(`/locacao/${encodeURIComponent(r.codigo)}/decimos`)))); } catch (erro) { falhou($m, erro); }
}

async function reajustes(r) {
    const $m = janela("Histórico de reajustes", `${titulo(r)} · reajustes anuais do aluguel de cada imóvel`, "modal-lg");
    try {
        const itens = lista(await consultar(`/locacao/${encodeURIComponent(r.codigo)}/reajustes`));
        const linhas = itens.map((x) => `<tr>
            <td class="text-nowrap">${dataBr(x.data)}</td>
            <td>${escapar(x.imovel_nome || (x.imovel ? `Imóvel ${x.imovel}` : ""))}</td>
            <td>${escapar(x.indice_nome || x.indice || "")}</td>
            <td class="text-right grid-numero">${x.percentual !== undefined && x.percentual !== null ? `${Number(x.percentual).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%` : "—"}</td>
            <td class="text-right grid-numero">${moeda(x.valor_anterior)}</td>
            <td class="text-right grid-numero"><b>${moeda(x.valor_novo)}</b></td></tr>`);
        $m.find(".modal-body").html(tabela([["Data"], ["Imóvel"], ["Índice"], ["%", 1], ["Valor anterior", 1], ["Valor novo", 1]], linhas, "Nenhum reajuste neste contrato."));
    } catch (erro) { falhou($m, erro); }
}

async function observacoes(r) {
    const $m = janela("Histórico de observações", `${titulo(r)} · aprovação, cancelamento, ativação e observações registradas`, "modal-lg");
    try { $m.find(".modal-body").html(tabelaObservacoes(lista(await consultar(`/locacao/${encodeURIComponent(r.codigo)}/observacoes`)))); } catch (erro) { falhou($m, erro); }
}

async function registrarObservacao(r) {
    const resposta = await Swal.fire({
        title: `Observação no contrato ${escapar(r.codigo)}`,
        input: "textarea",
        inputLabel: "Texto da observação",
        inputPlaceholder: "Ex.: locatário pediu a revisão do valor",
        inputAttributes: { maxlength: 2000 },
        inputValidator: (v) => (!String(v || "").trim() ? "Escreva a observação." : undefined),
        showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/locacao/${encodeURIComponent(r.codigo)}/observacoes`, { observacao: String(resposta.value).trim() });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível registrar a observação");
    toastr["success"]((resultado.dados && resultado.dados.message) || "Observação registrada.", "Sucesso");
}

async function duplicar(r) {
    const sugestao = (() => {
        if (!dataValida(r.vigencia_final)) return hojeIso();
        const d = new Date(`${String(r.vigencia_final).slice(0, 10)}T12:00:00`);
        d.setDate(d.getDate() + 1);
        return d.toISOString().slice(0, 10);
    })();
    const resposta = await Swal.fire({
        icon: "question",
        title: `Duplicar o contrato ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">Cria um contrato novo com o locatário, os imóveis, os fiadores e as condições deste, com a mesma duração. O contrato novo é criado <strong>sem parcelas</strong>: ele abre em seguida para você calcular as parcelas e salvar. Os descontos e a Res Sperata não são copiados.</p>
            <label for="swal_vigencia" class="d-block text-left mb-1">Início da nova vigência</label>
            <input type="date" id="swal_vigencia" class="form-control mb-2" value="${sugestao}">
            <div class="custom-control custom-checkbox text-left">
                <input type="checkbox" class="custom-control-input" id="swal_anexos">
                <label class="custom-control-label" for="swal_anexos">Copiar também os anexos</label>
            </div>`,
        preConfirm: () => {
            const v = document.getElementById("swal_vigencia").value;
            if (!v) { Swal.showValidationMessage("Informe o início da nova vigência."); return false; }
            return { vigencia_inicial: v, copiar_anexos: document.getElementById("swal_anexos").checked ? "S" : "N" };
        },
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/locacao/${encodeURIComponent(r.codigo)}/duplicar`, resposta.value);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível duplicar o contrato");
    const novo = resultado.dados && (resultado.dados.codigo || resultado.dados.numero);
    toastr["success"](`Contrato ${novo || ""} criado a partir do ${r.codigo}.`, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
    if (novo) setTimeout(() => (location.href = `${base()}/realty/leases/edit/${encodeURIComponent(novo)}`), 600);
}

async function mudarAtivo(r, ativar) {
    // A API exige o motivo (fica no histórico de observações do contrato, como no desktop)
    const confirma = await Swal.fire({
        icon: "question",
        title: ativar ? `Ativar a locação ${escapar(r.codigo)}?` : `Desativar a locação ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">${ativar
            ? "Os imóveis do contrato voltam a ficar locados e o que foi cancelado ao desativar (parcelas, 13º e demais lançamentos não faturados) volta a ficar em aberto. Imóvel em outra locação ativa impede a ativação."
            : "Os imóveis do contrato ficam livres para outra locação e tudo o que ainda não foi faturado (parcelas, 13º, descontos, extras, faturamento da loja e Res Sperata) é cancelado. O contrato não fica cancelado: pode ser ativado de novo."}</p>
            <label for="swal_motivo" class="d-block text-left mb-1">Motivo</label>
            <textarea id="swal_motivo" class="form-control" maxlength="2000" rows="3"></textarea>`,
        preConfirm: () => {
            const motivo = document.getElementById("swal_motivo").value.trim();
            if (!motivo) { Swal.showValidationMessage("Informe o motivo."); return false; }
            return { motivo };
        },
        showCancelButton: true, confirmButtonText: ativar ? "Ativar" : "Desativar", cancelButtonText: "Voltar",
    });
    if (!confirma.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/locacao/${encodeURIComponent(r.codigo)}/${ativar ? "ativar" : "desativar"}`, confirma.value);
    if (!resultado.ok) return avisarErroApi(resultado, ativar ? "Não foi possível ativar" : "Não foi possível desativar");
    lembrar({ codigo: r.codigo, situacao: ativar ? "A" : "I" });
    toastr["success"]((resultado.dados && resultado.dados.message) || (ativar ? "Locação ativada." : "Locação desativada."), "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

async function cancelar(r) {
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Cancelar a locação ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">O contrato fica cancelado e os imóveis ficam livres. Tudo o que ainda não foi faturado (parcelas, 13º, descontos, extras, faturamento da loja e Res Sperata) é cancelado. O boleto proporcional do distrato continua sendo gerado no SAX desktop.</p>
            <label for="swal_data" class="d-block text-left mb-1">Data do cancelamento</label>
            <input type="date" id="swal_data" class="form-control mb-2" value="${hojeIso()}">
            <label for="swal_motivo" class="d-block text-left mb-1">Motivo</label>
            <textarea id="swal_motivo" class="form-control" maxlength="2000" rows="3" placeholder="Ex.: locatário entregou as chaves"></textarea>`,
        preConfirm: () => {
            const data = document.getElementById("swal_data").value;
            const motivo = document.getElementById("swal_motivo").value.trim();
            if (!data) { Swal.showValidationMessage("Informe a data do cancelamento."); return false; }
            if (!motivo) { Swal.showValidationMessage("Informe o motivo do cancelamento."); return false; }
            return { data, motivo };
        },
        showCancelButton: true,
        confirmButtonText: "Cancelar a locação",
        confirmButtonColor: "#dc3545",
        cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/locacao/${encodeURIComponent(r.codigo)}/cancelar`, resposta.value);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível cancelar a locação");
    lembrar({ codigo: r.codigo, situacao: "C" });
    toastr["success"]((resultado.dados && resultado.dados.message) || "Locação cancelada.", "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesLocacao() {
    $(document).on("click", "[data-acao-locacao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-locacao");
        const r = contratos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "parcelas": parcelas(r); break;
            case "alterar_parcelas": window.location.href = `${base()}/realty/leases/parcels/${encodeURIComponent(r.codigo)}`; break;
            case "decimos": decimos(r); break;
            case "reajustes": reajustes(r); break;
            case "observacoes": observacoes(r); break;
            case "observacao": registrarObservacao(r); break;
            case "duplicar": duplicar(r); break;
            case "ativar": mudarAtivo(r, true); break;
            case "desativar": mudarAtivo(r, false); break;
            case "cancelar": cancelar(r); break;
            default: break;
        }
    });
}
