import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu, lembrar, urlTitulo } from "./acoes.js";

/*
 * Prévia do título na listagem de Recebimentos por imóvel (painel lateral, helpers/painel_detalhe.js), com
 * GET /recebimento_imovel/:codigo/resumo: o título, os valores, a locação, as ligações com o movimento (um proprietário
 * por linha, com a situação do repasse) e as ordens de repasse que já usaram o título.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/recebimento_imovel/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
export const dataBr = (d) => (d && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** Selos do título: pago ou pendente, repasse e as situações do recebimento. */
export function selos(r) {
    const s = [r.pago === "S" ? '<span class="badge badge-success">Pago</span>' : '<span class="badge badge-warning">Pendente</span>'];
    if (r.pago === "S" && r.repassar === "S") {
        s.push(r.repassado === "S"
            ? '<span class="badge badge-info" title="O título gerou lançamento definitivo numa ordem de repasse">Repassado</span>'
            : '<span class="badge badge-danger" title="Aluguel a repassar sem lançamento definitivo em ordem de repasse">Não repassado</span>');
    }
    [["descontado", "Descontado"], ["cartorio", "Em cartório"], ["caucao", "Em caução"], ["perdido", "Perdido"]]
        .forEach(([campo, rotulo]) => { if (r[campo] === "S") s.push(`<span class="badge badge-secondary">${rotulo}</span>`); });
    return s.join(" ");
}

function blocoVinculos(vinculos) {
    if (!vinculos || !vinculos.length) return '<p class="text-muted small mb-0">Sem ligação com o movimento da locação.</p>';
    return `<div class="table-responsive"><table class="table table-sm mb-0 small">
        <thead><tr><th>Proprietário</th><th>Lançamento</th><th class="text-right">Valor</th><th>Repasse</th></tr></thead>
        <tbody>${vinculos.map((v) => `<tr>
            <td>${escapar(v.proprietario_nome || "—")}${v.proprietario ? `<div class="grid-subtitulo">Cód. ${escapar(v.proprietario)}</div>` : ""}</td>
            <td>${escapar(v.tipo_lancamento_texto)}${v.competencia ? `<div class="grid-subtitulo">${escapar(String(v.competencia).padStart(2, "0"))}/${escapar(v.exercicio)}</div>` : ""}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(v.valor)}</td>
            <td>${v.repassar === "S" ? escapar(v.situacao_repasse_texto) : '<span class="text-muted">Não repassa</span>'}${v.ordem ? `<div class="grid-subtitulo">Ordem ${escapar(v.ordem)}</div>` : ""}</td>
        </tr>`).join("")}</tbody></table></div>`;
}

function blocoRepasses(repasses) {
    if (!repasses || !repasses.length) return '<p class="text-muted small mb-0">O título ainda não entrou em nenhuma ordem de repasse.</p>';
    return repasses.map((p) => linha(`Ordem ${escapar(p.ordem)}${p.proprietario ? ` · prop. ${escapar(p.proprietario)}` : ""}`,
        `${moeda(p.valor)} <span class="badge ${p.definitivo === "S" ? "badge-info" : "badge-light border"}">${p.definitivo === "S" ? "Definitivo" : "Prévia"}</span>`)).join("");
}

export function desenharResumo(r) {
    lembrar(r);
    const corpo = `
        <section class="pd-secao"><h3>Título</h3>
            <div class="mb-2">${selos(r)}</div>
            ${linha("Empresa", escapar(`${r.filial} - ${r.empresa_nome}`))}
            ${linha("Código", escapar(r.codigo))}
            ${linha("Parcela", Number(r.parcela) ? escapar(r.parcela) : "")}
            ${linha("Nosso número", escapar(r.num_bloqueto))}
            ${linha("Lançamento", escapar(dataBr(r.data_lancamento)))}
            ${linha("Vencimento", escapar(dataBr(r.vencimento)))}
            ${linha("Pagamento", escapar(dataBr(r.data_pagamento)) || '<span class="text-muted">—</span>')}
        </section>
        <section class="pd-secao"><h3>Valores</h3>
            ${linha("Valor", `<b>${moeda(r.valor)}</b>`)}
            ${Number(r.juros) ? linha("Juros", moeda(r.juros)) : ""}
            ${Number(r.multa) ? linha("Multa", moeda(r.multa)) : ""}
            ${Number(r.desconto) ? linha("Desconto", moeda(r.desconto)) : ""}
            ${linha("Valor pago", `<b>${moeda(r.valor_pago)}</b>`)}
        </section>
        <section class="pd-secao"><h3>Locação</h3>
            ${linha("Locatário", `${escapar(r.locatario_nome)}<div class="grid-subtitulo">Cód. ${escapar(r.locatario)}</div>`)}
            ${linha("Imóvel", escapar(r.imovel_nome || (r.imovel ? `Imóvel ${r.imovel}` : "")))}
            ${linha("Locação", r.locacao ? escapar(r.locacao) : "")}
            ${linha("Tipo de loja", escapar(r.tipo_loja_texto))}
        </section>
        <section class="pd-secao"><h3>Proprietários e repasse</h3>${blocoVinculos(r.vinculos)}</section>
        <section class="pd-secao"><h3>Ordens de repasse</h3>${blocoRepasses(r.repasses)}</section>`;
    const aviso = avisoPermissao("titulo");
    const rodape = rodapePrevia({
        // Sem a permissão do Contas a receber o botão continua e o clique mostra o aviso
        abrir: aviso ? `#" data-sem-permissao="${escapar(aviso)}` : urlTitulo(r),
        rotuloAbrir: "Abrir o título",
        menu: itensMenu(r),
    });
    return { titulo: escapar(r.documento || `Título ${r.codigo}`), subtitulo: `${escapar(r.locatario_nome)} · ${escapar(r.imovel_nome || `locação ${r.locacao}`)}`, corpo, rodape };
}
