import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, base } from "../../../helpers/acoes_registro.js";

/*
 * Faturar (330.04), Faturar os pendentes, Estornar (330.07) e Transmitir as notas (033.20) da ordem de faturamento.
 * A API fatura e estorna em segundo plano (uma nota por pedido, cada uma na sua transação) e avisa no sino; esta janela
 * mostra a prévia obrigatória, acompanha o andamento (GET /ordem_faturamento/:id/andamento) e o resultado, com a
 * transmissão das notas geradas em lote pelo mesmo caminho do Gerenciador de faturamentos.
 * Decisões de 20/12/2026: api/docs/ordem_faturamento/02_faturar_estornar.md.
 */

const COR = "#375265";
const PENDENTES_NFE = ["", "N", "R"];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const lista = (itens, classe = "") => (itens.length ? `<ul class="text-left small mb-2 pl-3 ${classe}" style="max-height:14rem;overflow:auto">${itens.map((i) => `<li>${i}</li>`).join("")}</ul>` : "");

/* ---------- Faturar ---------- */

function htmlPrevia(p) {
    const entram = p.pedidos.filter((x) => x.entra);
    const fora = p.pedidos.filter((x) => !x.entra && !x.faturado);
    const ja = p.pedidos.filter((x) => x.faturado);
    const podeLiberar = p.permissoes && p.permissoes.liberar_credito;
    const linhaPedido = (x) => `<b>Pedido ${escapar(x.pedido)}</b>${x.contrato ? " (contrato)" : ""} · ${escapar(x.cliente_nome || x.cliente)}`;
    const blocos = [
        `<div class="d-flex flex-wrap justify-content-center mb-3" style="gap:.75rem">
            <div class="border rounded px-3 py-2"><div class="small text-muted">Notas</div><b>${p.resumo.notas}</b></div>
            <div class="border rounded px-3 py-2"><div class="small text-muted">Total estimado</div><b>${moeda(p.resumo.total)}</b></div>
            <div class="border rounded px-3 py-2"><div class="small text-muted">Ficam de fora</div><b>${p.resumo.fora}</b></div>
            ${ja.length ? `<div class="border rounded px-3 py-2"><div class="small text-muted">Já faturados</div><b>${ja.length}</b></div>` : ""}
        </div>`,
        entram.length ? `<p class="text-left small font-weight-bold mb-1">Notas a gerar (nesta ordem)</p>${lista(entram.map((x) => `${linhaPedido(x)} · ${moeda(x.valor)}${x.parcela ? ` · parcela ${x.parcela.parcela} venc. ${escapar(x.parcela.vencimento.split("-").reverse().join("/"))}${x.parcela.proporcional ? " (proporcional)" : ""}` : ""}${x.avisos.length ? `<br><span class="text-warning">${x.avisos.map(escapar).join("<br>")}</span>` : ""}`))}` : "",
        fora.length ? `<p class="text-left small font-weight-bold mb-1 text-danger">Ficam de fora</p>${lista(fora.map((x) => {
            const liberar = x.credito && x.credito.bloqueado && x.credito.pode_liberar && podeLiberar
                ? `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input liberar-credito" id="lib_${escapar(x.pedido)}" value="${escapar(x.pedido)}"><label class="custom-control-label" for="lib_${escapar(x.pedido)}">Liberar a venda e faturar mesmo assim</label></div>`
                : (x.credito && x.credito.bloqueado && !podeLiberar
                    ? '<br><span class="small">Para faturar mesmo assim, quem tem a permissão 031.08 (Liberar venda) usa "Faturar os pendentes" e libera a venda.</span>' : "");
            return `${linhaPedido(x)}<br><span class="text-muted">${escapar(x.motivo)}</span>${liberar}`;
        }))}` : "",
        `<p class="small text-muted text-left mb-0">O valor é uma estimativa (os impostos são calculados na nota). O faturamento roda em segundo plano: pode fechar esta janela, o sino avisa quando terminar. Pedido que der erro fica pendente e a ordem continua em aberto para "Faturar os pendentes".</p>`,
    ];
    return blocos.join("");
}

/** Prévia + confirmação + início. Devolve true quando o faturamento começou (e acompanha até o fim). */
export async function faturarOrdem(r, { pendentes = false, aoTerminar = () => {} } = {}) {
    Swal.fire({ title: "Montando a prévia…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent(r.codigo)}/faturar`);
    if (!resp.ok) { await avisarErroApi(resp, "Não foi possível montar a prévia"); return false; }
    const p = resp.dados;
    if (p.em_execucao) return acompanhar(r, { aoTerminar });
    if (p.mensagem) {
        await Swal.fire({ icon: "info", title: "Faturamento pelo SAX desktop", html: escapar(p.mensagem), confirmButtonText: "Entendi", confirmButtonColor: COR });
        return false;
    }
    const titulo = `${pendentes ? "Faturar os pendentes da" : "Faturar a"} ordem ${escapar(p.ordem.codigo_real)}`;
    const escolha = await Swal.fire({
        icon: p.resumo.notas ? "question" : "warning", title: titulo, html: htmlPrevia(p), width: "46rem",
        showCancelButton: true, confirmButtonText: p.resumo.notas ? `Faturar ${p.resumo.notas} nota(s)` : "Faturar", cancelButtonText: "Voltar", confirmButtonColor: COR,
        didOpen: () => {
            const atualizar = () => {
                const n = p.resumo.notas + $(Swal.getHtmlContainer()).find(".liberar-credito:checked").length;
                Swal.getConfirmButton().disabled = n === 0;
                Swal.getConfirmButton().textContent = `Faturar ${n} nota(s)`;
            };
            $(Swal.getHtmlContainer()).on("change", ".liberar-credito", atualizar);
            atualizar();
        },
        preConfirm: () => $(Swal.getHtmlContainer()).find(".liberar-credito:checked").map((_, el) => Number(el.value)).get(),
    });
    if (!escolha.isConfirmed) return false;
    const ini = await api_requisicao("POST", `/ordem_faturamento/${encodeURIComponent(r.codigo)}/faturar`, { liberar_credito: escolha.value || [] });
    if (!ini.ok) { await avisarErroApi(ini, "Não foi possível faturar a ordem"); return false; }
    return acompanhar(r, { aoTerminar });
}

/* ---------- Estornar ---------- */

export async function estornarOrdem(r, { aoTerminar = () => {} } = {}) {
    Swal.fire({ title: "Carregando as notas…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent(r.codigo)}`);
    if (!resp.ok) { await avisarErroApi(resp, "Não foi possível carregar a ordem"); return false; }
    const o = resp.dados;
    if (!o.faturamentos.length) {
        await Swal.fire({ icon: "info", title: "Nada a estornar", text: "A ordem não tem notas geradas.", confirmButtonText: "Entendi", confirmButtonColor: COR });
        return false;
    }
    const ok = await Swal.fire({
        icon: "warning", title: `Estornar a ordem ${escapar(o.codigo_real)}`, width: "42rem",
        html: `<p class="text-left small">As ${o.faturamentos.length} nota(s) da ordem serão excluídas, uma a uma, como no Gerenciador de faturamentos: o estoque volta, os títulos das notas saem (o título da parcela do contrato gerado antes da nota fica, só desligado), os pedidos voltam a ficar em aberto e a parcela do contrato daquela nota volta a ficar livre.</p>
            ${lista(o.faturamentos.map((f) => `${escapar(f.nota)} · ${escapar(f.cliente_nome || "")} · ${moeda(f.total)}${PENDENTES_NFE.includes(f.situacao_nfe) ? "" : ' <span class="text-danger">(NF-e transmitida: não é excluída)</span>'}`))}
            <p class="text-left small text-muted mb-0">Nota com NF-e transmitida, título pago ou outro movimento fica e aparece no resultado; as outras são excluídas. A ordem volta para em aberto só quando não sobra nota.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const ini = await api_requisicao("POST", `/ordem_faturamento/${encodeURIComponent(r.codigo)}/estornar`, {});
    if (!ini.ok) { await avisarErroApi(ini, "Não foi possível estornar a ordem"); return false; }
    return acompanhar(r, { aoTerminar });
}

/* ---------- Andamento e resultado ---------- */

/** Acompanha a execução em segundo plano até terminar (ou o usuário fechar a janela) e mostra o resultado. */
export async function acompanhar(r, { aoTerminar = () => {} } = {}) {
    let fechou = false;
    Swal.fire({
        title: "Processando a ordem…", html: '<p class="small mb-2" id="andamento_ordem">Iniciando…</p><div class="progress"><div class="progress-bar" id="barra_ordem" style="width:0%"></div></div>',
        showConfirmButton: true, confirmButtonText: "Continuar em segundo plano", confirmButtonColor: COR, allowOutsideClick: false,
    }).then(() => { fechou = true; });
    let a = null;
    for (;;) {
        await esperar(1500);
        const resp = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent(r.codigo)}/andamento`);
        if (!resp.ok) { if (!fechou) await avisarErroApi(resp, "Não foi possível acompanhar a ordem"); return false; }
        a = resp.dados;
        const u = a.ultima || {};
        if (!fechou && u.total) {
            $("#andamento_ordem").text(`${u.operacao === "estornar" ? "Estornando" : "Faturando"}: ${u.feitos || 0} de ${u.total}.`);
            $("#barra_ordem").css("width", `${Math.round(((u.feitos || 0) * 100) / u.total)}%`);
        }
        if (!a.em_execucao && u.situacao !== "P") break;
        if (fechou) { toastr["info"]("A ordem continua sendo processada. O sino avisa quando terminar.", "Segundo plano"); return true; }
    }
    if (fechou) { toastr["success"]("Processamento da ordem concluído: veja o aviso no sino.", "Ordem de faturamento"); aoTerminar(); return true; }
    await mostrarResultado(r, a.ultima || {});
    aoTerminar();
    return true;
}

async function mostrarResultado(r, u) {
    const estorno = u.operacao === "estornar";
    const notas = u.notas || [];
    const pend = u.pendencias || [];
    const fiscais = notas.filter((n) => !estorno && ["55", "65"].includes(String(n.modelo || "")));
    const html = `
        ${u.erro ? `<p class="text-danger small text-left">${escapar(u.erro)}</p>` : ""}
        <p class="text-left small font-weight-bold mb-1">${estorno ? "Notas excluídas" : "Notas geradas"}: ${notas.length}</p>
        ${lista(notas.map((n) => (estorno ? escapar(n.descricao) : `${escapar(n.serie)}-${escapar(n.numero)} · pedido ${escapar(n.pedido)} · ${escapar(n.cliente)} · ${moeda(n.total)}`)))}
        ${pend.length ? `<p class="text-left small font-weight-bold mb-1 text-danger">${estorno ? "Não excluídas" : "Pendentes"}: ${pend.length}</p>
            ${lista(pend.map((x) => `${estorno ? escapar(x.descricao) : `Pedido ${escapar(x.pedido)} · ${escapar(x.cliente)}`}<br><span class="text-muted">${escapar(x.motivo)}</span>`))}
            ${estorno ? "" : '<p class="small text-muted text-left mb-0">Resolva o motivo e use "Faturar os pendentes": só os pedidos sem nota são faturados.</p>'}` : ""}
        <p class="small text-left mt-2 mb-0">Situação da ordem: <b>${u.situacao_ordem === "F" ? "Faturada" : u.situacao_ordem === "C" ? "Cancelada" : "Em aberto"}</b></p>`;
    const res = await Swal.fire({
        icon: u.situacao === "E" ? "error" : pend.length ? "warning" : "success", title: escapar(u.titulo || "Ordem processada"), html, width: "44rem",
        showConfirmButton: true, confirmButtonText: fiscais.length ? `Transmitir ${fiscais.length} nota(s)` : "Fechar", confirmButtonColor: COR,
        showCancelButton: fiscais.length > 0, cancelButtonText: "Depois",
    });
    if (res.isConfirmed && fiscais.length) await transmitirNotas(fiscais.map((n) => ({ codigo: n.nota, descricao: `${n.serie}-${n.numero}` })));
}

/* ---------- Transmitir em lote ---------- */

/** Transmite as notas uma a uma pelo POST /faturamentos/transmitir (033.20 conferida na API). notas: [{ codigo, descricao }]. */
export async function transmitirNotas(notas) {
    const aviso = $(".tela").first().attr("data-aviso-transmitir");
    if (aviso) { await Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" }); return; }
    const certas = [];
    const erros = [];
    Swal.fire({ title: "Transmitindo as notas…", html: '<p class="small mb-0" id="andamento_transmissao"></p>', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    for (const [i, n] of notas.entries()) {
        $("#andamento_transmissao").text(`${i + 1} de ${notas.length}: ${n.descricao}`);
        const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: n.codigo, xml: false, pdf: false, email: false });
        if (!r.ok) {
            if (r.status === 403) return avisarErroApi(r, "Não foi possível transmitir");
            // Cadastro incompleto no SysNF (422) lista cada pendência em `erros`; erro interno vem em `error`
            const pendencias = Array.isArray(r.dados?.erros) ? r.dados.erros.filter((e) => typeof e === "string") : [];
            const motivo = pendencias.length ? pendencias.join(" ") : (r.mensagem || r.dados?.error || (r.status ? `erro ${r.status}` : "sem resposta da API"));
            erros.push(`${escapar(n.descricao)}: ${escapar(motivo)}`);
        } else if (r.dados && r.dados.erro) erros.push(`${escapar(n.descricao)}: ${escapar(r.dados.mensagem || "não autorizada")}`);
        else certas.push(escapar(n.descricao));
    }
    await Swal.fire({
        icon: erros.length ? "warning" : "success", title: `${certas.length} de ${notas.length} nota(s) transmitida(s)`, width: "42rem",
        html: `${lista(certas)}${erros.length ? `<p class="text-left small font-weight-bold text-danger mb-1">Não autorizadas</p>${lista(erros)}<p class="small text-muted text-left mb-0">As notas continuam gravadas: corrija e transmita de novo pelo Gerenciador de faturamentos.</p>` : ""}`,
        confirmButtonText: "Fechar", confirmButtonColor: COR,
    });
}

/** Notas da ordem ainda não transmitidas (modelo 55/65), para o "Transmitir as notas" da tela. */
export function notasATransmitir(o) {
    return (o.faturamentos || []).filter((f) => ["55", "65"].includes(String(f.modelo || "")) && PENDENTES_NFE.includes(String(f.situacao_nfe || "")))
        .map((f) => ({ codigo: f.codigo, descricao: f.nota }));
}

export const abrirNota = (codigo) => { location.href = `${base()}/financial/billings/view/${encodeURIComponent(codigo)}`; };
