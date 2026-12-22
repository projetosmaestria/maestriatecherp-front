import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, moeda, qtd, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { SITUACOES } from "./comum.js";
import { abrirTermo } from "./termo.js";
import { abrirLancamento } from "./despesas.js";

/*
 * Menu "Mais ações" dos retrabalhos (linha da grid, rodapé da prévia e tela do registro): ver/alterar, mudar a situação (1048.08),
 * ver os custos, gerar a OP de retrabalho (1048.06), abrir a OP de retrabalho e a OP original (424.01), abrir o pedido
 * (019.01), os retrabalhos do mesmo pedido, o termo de entrega (gerar/enviar com 1048.09), as despesas (ver e lançar com
 * 1048.10) e excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o
 * clique mostra o aviso; a API confere de novo.
 */

/** HTML dos itens do menu para um retrabalho (linha da API). */
export function menuAcoes(r) {
    const outras = Object.keys(SITUACOES).filter((s) => s !== r.situacao);
    const semOp = "Este retrabalho ainda não tem OP de retrabalho.";
    return itensMenu([
        ["Retrabalho", [
            ["ver", "fa-eye", "Ver retrabalho"],
            ["alterar", "fa-pen", "Alterar"],
            ...outras.map((s) => [`situacao_${s}`, s === "R" ? "fa-check-circle" : "fa-exchange-alt", `Marcar como ${SITUACOES[s].toLowerCase()}`, { permissao: "situacao" }]),
            // Abre com a consulta (1048.01): os termos gerados e o PDF; gerar e enviar conferem a 1048.09 dentro da janela
            ["termo", "fa-file-signature", "Termo de entrega...", { permissao: "consultar" }],
        ]],
        ["Custos e produção", [
            ["custos", "fa-coins", "Ver os custos"],
            ["gerar_op", "fa-industry", "Gerar OP de retrabalho...", { indisponivel: r.op_retrabalho ? `Este retrabalho já tem a OP de retrabalho ${r.op_retrabalho}.` : "" }],
            ["abrir_op", "fa-clipboard-list", "Abrir a OP de retrabalho", { permissao: "ver_op", indisponivel: r.op_retrabalho ? "" : semOp }],
            ["abrir_op_original", "fa-clipboard", "Abrir a OP original", { permissao: "ver_op", indisponivel: r.op ? "" : "O retrabalho foi registrado pelo pedido, sem a OP original." }],
        ]],
        ["Despesas", [
            ["despesas", "fa-receipt", `Despesas${Number(r.despesas_pendentes) ? ` (${Number(r.despesas_pendentes)} a aprovar)` : ""}`, { permissao: "consultar" }],
            ["lancar_despesa", "fa-plus-circle", "Lançar despesa...", { permissao: "despesas" }],
        ]],
        ["Pedido", [
            ["abrir_pedido", "fa-file-invoice", "Abrir o pedido", { permissao: "ver_pedido", indisponivel: r.pedido ? "" : "Este retrabalho não tem pedido." }],
            ["mesmo_pedido", "fa-history", "Retrabalhos do mesmo pedido", { indisponivel: r.pedido ? "" : "Este retrabalho não tem pedido." }],
        ]],
        ["Exclusão", [
            ["excluir", "fa-trash-alt", "Excluir"],
        ]],
    ], { atributo: "acao-retrabalho", codigo: r.codigo });
}

/** Recusas da API: 409 com os conflitos e 422 com a lista de erros. */
export function avisarRecusa(r, titulo) {
    const itens = (r.dados && (r.dados.erros || (r.dados.conflitos || []).map((c) => c.motivo))) || [];
    if (![409, 422].includes(r.status) || !itens.length) return avisarErroApi(r, titulo);
    // A mensagem do 409 às vezes já traz os motivos: aí não repete a lista
    const mensagem = String(r.mensagem || "");
    const lista = mensagem && itens.every((t) => mensagem.includes(t)) ? [] : itens;
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `${r.status === 409 && mensagem ? `<p class="mb-2">${escapar(mensagem)}</p>` : ""}${lista.length ? `<ul class="text-left small mb-0">${lista.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : ""}`,
        confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
    });
}

/** Exclui os retrabalhos (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir retrabalho(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? As fotos e os arquivos saem junto. Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/retrabalho?ids=${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhum retrabalho foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Muda a situação de um ou mais retrabalhos (um por vez na API). Devolve true quando mudou algum. */
export async function mudarSituacao(codigos, situacao) {
    const nome = SITUACOES[situacao].toLowerCase();
    if (codigos.length > 1) {
        const ok = await Swal.fire({
            icon: "question", title: "Mudar a situação",
            html: `Marcar os <b>${codigos.length}</b> retrabalhos selecionados como <b>${escapar(nome)}</b>?`,
            showCancelButton: true, confirmButtonText: "Mudar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return false;
    }
    const falhas = [];
    let feitos = 0;
    for (const codigo of codigos) {
        const r = await api_requisicao("PUT", `/retrabalho/${codigo}/situacao`, { situacao });
        if (r.ok) feitos += 1;
        else if (r.status === 403) { avisarErroApi(r, "Sem permissão"); return feitos > 0; }
        else falhas.push(`Retrabalho ${codigo}: ${r.mensagem || `erro ${r.status}`}`);
    }
    if (falhas.length) {
        Swal.fire({ icon: "warning", title: `${feitos} de ${codigos.length} alterado(s)`, html: `<ul class="text-left small mb-0">${falhas.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
    } else {
        toastr["success"](codigos.length > 1 ? `${feitos} retrabalhos marcados como ${nome}.` : `Retrabalho ${codigos[0]}: ${nome}.`);
    }
    return feitos > 0;
}

/** Aviso da OP de retrabalho recusada: o motivo (ex.: produto sem roteiro ou sem estrutura) e o que fazer. */
function avisarRecusaOp(r) {
    const motivos = (r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : []).filter((t) => typeof t === "string" && t);
    if (r.status !== 422 || !motivos.length) return avisarRecusa(r, "Não foi possível gerar a OP de retrabalho");
    return Swal.fire({
        icon: "warning", title: "A OP de retrabalho não pode ser criada",
        html: `<p class="mb-2 text-left">${motivos.length > 1 ? "Motivos:" : "Motivo:"}</p><ul class="text-left mb-0">${motivos.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
    });
}

/** Gera a OP de retrabalho (confere antes e pede a quantidade). Devolve o código da OP gerada ou 0. */
export async function gerarOp(codigo) {
    const r0 = await api_requisicao("GET", `/retrabalho/${codigo}`);
    if (!r0.ok) { avisarErroApi(r0, "Retrabalho não disponível"); return 0; }
    const r = r0.dados;
    if (r.op_retrabalho) { toastr["info"](`O retrabalho ${codigo} já tem a OP de retrabalho ${r.op_retrabalho}.`); return 0; }
    if (!r.produto) {
        Swal.fire({ icon: "info", title: "Escolha o produto antes", text: "A OP de retrabalho é do produto do retrabalho. Altere o retrabalho, escolha o item do pedido (ou a OP original) e gere a OP de novo.", confirmButtonText: "Entendi" });
        return 0;
    }
    // Confere antes de pedir a quantidade: sem roteiro ou estrutura do produto, a OP não pode ser criada
    const v = await api_requisicao("POST", `/retrabalho/${codigo}/gerar_op`, { verificar: true });
    if (!v.ok) { avisarRecusaOp(v); return 0; }
    const ok = await Swal.fire({
        icon: "question", title: "Gerar OP de retrabalho",
        html: `<p class="mb-2">Gera uma ordem de produção do produto <b>${escapar(`${r.produto} - ${r.produto_descricao || ""}`)}</b> com o roteiro e a estrutura dele, no lote <b>RET-${escapar(codigo)}</b>.
            O material empenhado e as horas apontadas nela entram no custo do retrabalho.${r.situacao === "A" ? " O retrabalho passa a <b>Em produção</b>." : ""}</p>
            <label for="rt_qtd_op" class="d-block text-left small mb-1">Quantidade</label>
            <input type="number" id="rt_qtd_op" class="form-control" min="0.001" step="any" value="1" inputmode="decimal">`,
        showCancelButton: true, confirmButtonText: "Gerar OP", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        focusConfirm: false,
        preConfirm: () => {
            const v = Number(String(document.getElementById("rt_qtd_op").value).replace(",", "."));
            if (!(v > 0)) { Swal.showValidationMessage("Informe uma quantidade maior que zero."); return false; }
            return v;
        },
    });
    if (!ok.isConfirmed) return 0;
    const g = await api_requisicao("POST", `/retrabalho/${codigo}/gerar_op`, { quantidade: ok.value });
    if (!g.ok) { avisarRecusaOp(g); return 0; }
    toastr["success"](g.dados.message, "Sucesso");
    return g.dados.op_retrabalho;
}

/** Detalhe das despesas no custo: "2 aguardando aprovação (R$ 350,00) · aprovadas R$ 120,00". */
export function textoDespesas(c) {
    const pendentes = Number(c.despesas_pendentes_quantidade) || 0;
    return [
        pendentes ? `${pendentes} aguardando aprovação (${moeda(c.despesas_pendentes)})` : "",
        pendentes && Number(c.despesas_aprovadas) ? `aprovadas ${moeda(c.despesas_aprovadas)}` : "",
    ].filter(Boolean).join(" · ");
}

/** HTML dos custos (janela "Ver os custos" e seção Custos do cadastro). */
export function htmlCustos(c, { aviso = true } = {}) {
    const linha = (rotulo, valor, destaque) => `<tr${destaque ? ' class="font-weight-bold"' : ""}><td>${rotulo}</td><td class="text-right grid-numero">${valor}</td></tr>`;
    const resumo = `<table class="table table-sm grid-padrao mb-3"><tbody>
        ${linha("Material (empenho da OP de retrabalho)", moeda(c.material))}
        ${linha(`Mão de obra (${qtd(c.horas, 2)} h × ${moeda(c.custo_hora)})`, moeda(c.mao_obra))}
        ${linha(`Despesas${textoDespesas(c) ? ` <span class="grid-subtitulo">· ${textoDespesas(c)}</span>` : ""}`, moeda(c.despesas ?? c.outros))}
        ${linha('Outros gastos vinculados <span class="grid-subtitulo">· contas a pagar ligadas ao retrabalho</span>', moeda(c.gastos_vinculados))}
        ${linha("Total", moeda(c.total), true)}</tbody></table>`;
    const semHora = aviso && c.sem_custo_hora
        ? `<div class="alert alert-warning py-2 small"><i class="fas fa-exclamation-triangle mr-1"></i>O custo da hora de retrabalho da empresa está zerado: as horas apontadas não entram no custo.
            Informe o valor em <b>Parâmetros e Configurações &gt; Empresas &gt; Parâmetros da empresa &gt; Regras das telas</b> (assunto "PPCP: retrabalhos").</div>` : "";
    const op = c.op_retrabalho
        ? `<p class="mb-2"><b>OP de retrabalho ${escapar(c.op_retrabalho.codigo)}</b> · ${escapar(c.op_retrabalho.descricao || "")} · ${qtd(c.op_retrabalho.quantidade)} · ${escapar(c.op_retrabalho.situacao_nome)}</p>`
        : '<p class="text-muted mb-2">Sem OP de retrabalho: o custo é só o das despesas e o das contas a pagar vinculadas.</p>';
    const componentes = c.componentes && c.componentes.length ? `<h6 class="mt-3">Material</h6>${tabela([["Componente"], ["Quantidade", true], ["Custo", true], ["Total", true]],
        c.componentes.map((m) => `<tr><td>${escapar(`${m.produto} - ${m.descricao}`)}${m.base === "previsto" ? ' <span class="badge badge-light border">previsto</span>' : ""}</td>
            <td class="text-right grid-numero">${qtd(m.base === "utilizado" ? m.utilizado : m.previsto)}</td><td class="text-right grid-numero">${moeda(m.custo)}</td><td class="text-right grid-numero">${moeda(m.total)}</td></tr>`), "")}` : "";
    const apontamentos = c.apontamentos && c.apontamentos.length ? `<h6 class="mt-3">Horas apontadas</h6>${tabela([["Etapa"], ["Situação"], ["Horas", true]],
        c.apontamentos.map((a) => `<tr><td>${escapar(a.descricao)}</td><td>${escapar(a.situacao || "")}</td><td class="text-right grid-numero">${qtd(a.horas, 2)}</td></tr>`), "")}` : "";
    return `${semHora}${op}${resumo}${componentes}${apontamentos}`;
}

async function verCustos(codigo) {
    const $m = janela(`Custos do retrabalho ${escapar(codigo)}`, "Material do empenho, horas apontadas na OP de retrabalho e despesas", "modal-lg");
    try {
        const c = await consultar(`/retrabalho/${codigo}/custos`);
        $m.find(".modal-body").html(htmlCustos(c));
    } catch (r) { falhou($m, r); }
}

/**
 * Liga os cliques do menu. aoConcluir({ excluido }) roda depois de gravar (recarregar a grid ou a tela);
 * mesmoPedido(r) filtra a listagem pelo pedido (sem ela, abre a listagem filtrada).
 */
export function ligarAcoes({ aoConcluir, registro = () => null, mesmoPedido = null }) {
    $(document).on("click", "[data-acao-retrabalho]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-retrabalho"));
        const codigo = String($(this).data("codigo"));
        const ir = (caminho) => { location.href = `${base()}/${caminho}`; };
        const lerRegistro = async () => registro(codigo) || (await api_requisicao("GET", `/retrabalho/${codigo}`)).dados || {};
        if (acao.startsWith("situacao_")) {
            if (await mudarSituacao([codigo], acao.slice(9))) aoConcluir({});
            return;
        }
        switch (acao) {
            case "ver": return ir(`ppcp/reworks/view/${codigo}`);
            case "alterar": return ir(`ppcp/reworks/edit/${codigo}`);
            case "custos": return verCustos(codigo);
            case "termo": return abrirTermo(codigo, { aoConcluir: () => aoConcluir({}) });
            case "despesas":
                // No próprio cadastro: abre a seção; na listagem: abre o cadastro já na seção
                if (document.getElementById("despesas_corpo") && String($(".tela").first().data("id")) === codigo) {
                    $("#secao_despesas").collapse("show");
                    return document.getElementById("card_despesas").scrollIntoView({ behavior: "smooth", block: "start" });
                }
                return ir(`ppcp/reworks/view/${codigo}#despesas`);
            case "lancar_despesa": return abrirLancamento({ retrabalho: codigo, aoGravar: () => aoConcluir({ despesa: true }) });
            case "gerar_op": return (await gerarOp(codigo)) && aoConcluir({});
            case "abrir_op": return ir(`ppcp/production_orders/view/${(await lerRegistro()).op_retrabalho}`);
            case "abrir_op_original": return ir(`ppcp/production_orders/view/${(await lerRegistro()).op}`);
            case "abrir_pedido": return ir(`sales/details_view/${(await lerRegistro()).pedido}`);
            case "mesmo_pedido": {
                const r = await lerRegistro();
                if (mesmoPedido) return mesmoPedido(r);
                try { sessionStorage.setItem("retrabalhos_filtros", JSON.stringify({ busca: r.pedido_numero || String(r.pedido) })); } catch (erro) { /* sem armazenamento */ }
                return ir("ppcp/reworks");
            }
            case "excluir":
                if (await excluir([codigo], `o retrabalho ${codigo}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
