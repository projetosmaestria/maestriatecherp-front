import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, dataBr, escapar, base, janela, tabela as tabelaHtml } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { nomeLote, seloValidade, qtd, registros } from "./listagem.js";

/*
 * Prévia do lote/série na listagem (GET /lotes_series/:id/rastreio): validade, fabricação, fornecedor, saldo por setor
 * e os últimos movimentos (entradas e saídas com a nota e o fornecedor/cliente). "Abrir rastreio" (duplo clique ou
 * Enter) mostra todos os movimentos numa janela.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const TIPOS = { F: "Nota", A: "Acerto", B: "Balanço", T: "Transferência", Q: "Requisição", R: "Requerimento", C: "Corretor", P: "Produção", PU: "Produção (utilizado)", E: "Expedição", J: "Ajuste de empenho" };

function documento(m) {
    if (m.tipo === "F" && m.nota_codigo) {
        return `<a href="${base()}/financial/billings/view/${escapar(m.nota_codigo)}">Nota ${escapar(m.nota_numero)}${m.nota_serie ? ` série ${escapar(m.nota_serie)}` : ""}</a>`;
    }
    return `${escapar(TIPOS[m.tipo] || m.tipo)} ${escapar(m.chave)}`;
}

const movimentoHtml = (m) => `
    <div class="pd-linha">
        <span>${dataBr(m.data) || "—"} · ${documento(m)}${m.participante ? `<div class="grid-subtitulo">${escapar(m.participante)}</div>` : ""}</span>
        <span class="text-nowrap ${m.ent_sai === "S" ? "text-danger" : "text-success"}">${m.ent_sai === "S" ? "−" : "+"} ${qtd(m.quantidade)}${m.unidade ? " " + escapar(m.unidade) : ""}<div class="grid-subtitulo text-right">${escapar(m.setor_nome || "")}</div></span>
    </div>`;

function desenhar(d) {
    const l = d.lote;
    if (!registros.has(String(l.id))) registros.set(String(l.id), { codigo: l.id, produto: l.produto, produto_descricao: l.produto_descricao });
    const corpo = [
        bloco("Lote / série", [
            linha("Validade", `${l.validade ? dataBr(l.validade) + " " : ""}${seloValidade({ ...l, codigo: l.id })}`),
            linha("Fabricação", dataBr(l.fabricacao)),
            linha("Fornecedor", l.fornecedor ? `<a href="${base()}/general/providers/view/${escapar(l.fornecedor)}">${escapar(l.fornecedor_nome || l.fornecedor)}</a>` : ""),
            linha("Situação", l.ativo === "N" ? "Inativo" : "Ativo"),
        ].join("")),
        bloco("Saldo por setor", (d.setores.length ? d.setores.map((s) => linha(escapar(`${s.setor} - ${s.setor_nome}`), `<b>${qtd(s.saldo)}</b>`)).join("") : '<p class="text-muted small mb-0">Sem saldo em nenhum setor.</p>')
            + linha("Total", `<b>${qtd(d.saldo)}</b>`)),
        bloco(`Movimentos${d.movimentos.length > 8 ? " (últimos 8)" : ""}`, d.movimentos.length ? d.movimentos.slice(0, 8).map(movimentoHtml).join("") : '<p class="text-muted small mb-0">Nenhum movimento registrado.</p>'),
    ].join("");
    return {
        titulo: escapar(nomeLote({ ...l, codigo: l.id })),
        subtitulo: `${escapar(l.produto)} - ${escapar(l.produto_descricao || "")}`,
        corpo,
        // Sem tela de cadastro do lote: o botão principal abre o rastreio completo; o resto é o rodapé padrão
        rodape: rodapePrevia({ abrir: "#", rotuloAbrir: "Abrir rastreio", menu: menuAcoes({ codigo: l.id }) })
            .replace('<a href="#" class="btn btn-primary">', `<a href="#" class="btn btn-primary" data-abrir-rastreio="${escapar(l.id)}">`),
    };
}

async function carregar(id) {
    const r = await api_requisicao("GET", `/lotes_series/${id}/rastreio`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    return r.dados;
}

/** Janela com o rastreio completo (todos os movimentos do lote). */
export async function abrirRastreio(id) {
    const $m = janela("Rastreio do lote/série", "Carregando…", "modal-lg");
    let d;
    try { d = await carregar(id); } catch (e) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${e.status === 403 ? e.mensagem : escapar(e.mensagem || "Não foi possível carregar agora.")}</div>`);
        return;
    }
    const l = d.lote;
    $m.find(".grid-subtitulo").first().html(`${escapar(nomeLote({ ...l, codigo: l.id }))} · ${escapar(l.produto)} - ${escapar(l.produto_descricao || "")}`);
    $m.find(".modal-body").html(`
        <p class="mb-2">${seloValidade({ ...l, codigo: l.id })} ${l.validade ? `validade ${dataBr(l.validade)}` : ""} · saldo total <b>${qtd(d.saldo)}</b>
            ${d.setores.map((s) => `<span class="badge badge-light border ml-1">${escapar(s.setor_nome)}: ${qtd(s.saldo)}</span>`).join("")}</p>
        ${tabelaHtml([["Data"], ["Documento"], ["Fornecedor / cliente"], ["Setor"], ["Quantidade", true]],
            d.movimentos.map((m) => `<tr><td class="text-nowrap">${dataBr(m.data) || "—"}</td><td>${documento(m)}</td><td>${escapar(m.participante || "")}</td><td>${escapar(m.setor_nome || "")}</td>
                <td class="text-right text-nowrap ${m.ent_sai === "S" ? "text-danger" : "text-success"}">${m.ent_sai === "S" ? "−" : "+"} ${qtd(m.quantidade)} ${escapar(m.unidade || "")}</td></tr>`),
            "Nenhum movimento registrado para este lote/série.")}`);
}

export function criarPrevia() {
    const painel = criarPainelDetalhe({ chave: "lotes_series", carregar, desenhar });
    painel.elemento.on("click", "[data-abrir-rastreio]", function (e) {
        e.preventDefault();
        abrirRastreio($(this).data("abrir-rastreio"));
    });
    return painel;
}
