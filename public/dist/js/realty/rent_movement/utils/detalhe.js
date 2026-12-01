import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu, lembrar, urlOrdem } from "./acoes.js";

/*
 * Prévia da linha do Movimento de aluguel por período (painel lateral, helpers/painel_detalhe.js), com
 * GET /movimento_aluguel/:chave/resumo: a ordem, a locação, os totais da linha, os lançamentos da ordem (inclusive a taxa
 * de administração) e os títulos a receber gerados, sem repetir o título.
 */

export async function carregarResumo(chave) {
    const r = await api_requisicao("GET", `/movimento_aluguel/${encodeURIComponent(chave)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
export const dataBr = (d) => (d && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const CORES_SITUACAO = { A: "badge-secondary", P: "badge-warning", F: "badge-success", C: "badge-danger" };

export const seloSituacao = (r) => `<span class="badge ${CORES_SITUACAO[r.situacao_ordem] || "badge-secondary"}">${escapar(r.situacao_ordem_texto)}</span>`;

function blocoLancamentos(lista) {
    if (!lista || !lista.length) return '<p class="text-muted small mb-0">Sem lançamentos.</p>';
    return `<div class="table-responsive"><table class="table table-sm mb-0 small">
        <thead><tr><th>Lançamento</th><th class="text-right">Bruto</th><th class="text-right">Desc.</th><th class="text-right">Valor</th></tr></thead>
        <tbody>${lista.map((l) => `<tr${l.tipo === "X" ? ' class="text-muted"' : ""}>
            <td>${escapar(l.tipo_texto)}${l.parcela ? ` · parc. ${escapar(l.parcela)}` : ""}${l.decimo === "S" ? " · 13º" : ""}
                <div class="grid-subtitulo">${escapar([l.servico ? `${l.servico} - ${l.servico_nome}` : "", l.deb_cre === "D" ? "débito" : ""].filter(Boolean).join(" · "))}</div></td>
            <td class="text-right text-nowrap">${l.tipo === "P" ? moeda(l.valor_aluguel).replace("R$", "").trim() : ""}</td>
            <td class="text-right text-nowrap">${l.tipo === "P" && Number(l.valor_desconto) ? moeda(l.valor_desconto).replace("R$", "").trim() : ""}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(l.valor_liquido).replace("R$", "").trim()}</td>
        </tr>`).join("")}</tbody></table></div>`;
}

function blocoTitulos(lista) {
    if (!lista || !lista.length) return '<p class="text-muted small mb-0">A ordem ainda não gerou títulos a receber para esta locação e este proprietário.</p>';
    return lista.map((t) => linha(`${escapar(t.documento)}<div class="grid-subtitulo">Venc. ${escapar(dataBr(t.vencimento))}</div>`,
        `${moeda(t.valor)} <span class="badge ${t.pago === "S" ? "badge-success" : "badge-warning"}">${t.pago === "S" ? "Pago" : "Pendente"}</span>`)).join("");
}

export function desenharResumo(r) {
    lembrar(r);
    const corpo = `
        <section class="pd-secao"><h3>Ordem de locação</h3>
            <div class="mb-2">${seloSituacao(r)}</div>
            ${linha("Ordem", `<b>${escapar(r.ordem)}</b> - ${escapar(r.ordem_descricao)}`)}
            ${linha("Vencimentos", `${escapar(dataBr(r.vencimento_inicial))} a ${escapar(dataBr(r.vencimento_final))}`)}
            ${linha("Empresa", escapar(`${r.filial} - ${r.empresa_nome}`))}
        </section>
        <section class="pd-secao"><h3>Locação</h3>
            ${linha("Locatário", `${escapar(r.locatario_nome)}<div class="grid-subtitulo">Cód. ${escapar(r.locatario)}</div>`)}
            ${linha("Proprietário", `${escapar(r.proprietario_nome)}<div class="grid-subtitulo">Cód. ${escapar(r.proprietario)}</div>`)}
            ${linha("Imóvel", escapar(r.imovel_nome))}
            ${r.imoveis_agrupados && r.imoveis_agrupados !== r.imovel_nome ? linha("Imóveis agrupados", escapar(r.imoveis_agrupados)) : ""}
            ${linha("Locação", escapar(r.locacao))}
        </section>
        <section class="pd-secao"><h3>Valores</h3>
            ${linha("Aluguel bruto", moeda(r.bruto))}
            ${linha("Desconto", moeda(r.desconto))}
            ${linha("Locação", `<b>${moeda(r.parcela)}</b>`)}
            ${linha("I.R.", moeda(r.ir))}
            ${linha("Outros", moeda(r.outros))}
            ${linha("Taxa de administração", moeda(r.taxa))}
        </section>
        <section class="pd-secao"><h3>Lançamentos</h3>${blocoLancamentos(r.lancamentos)}</section>
        <section class="pd-secao"><h3>Títulos gerados</h3>${blocoTitulos(r.titulos)}</section>`;
    const aviso = avisoPermissao("ordem");
    const rodape = rodapePrevia({
        // Sem a permissão das ordens de locação o botão continua e o clique mostra o aviso
        abrir: aviso ? `#" data-sem-permissao="${escapar(aviso)}` : urlOrdem(r),
        rotuloAbrir: "Abrir a ordem",
        menu: itensMenu(r),
    });
    return { titulo: `Ordem ${escapar(r.ordem)} · ${escapar(r.imovel_nome)}`, subtitulo: `${escapar(r.locatario_nome)} · ${escapar(r.proprietario_nome)}`, corpo, rodape };
}
