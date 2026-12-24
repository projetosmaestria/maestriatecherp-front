import { escapar, moeda, dataBr, janela, consultar, falhou, tabela } from "../../helpers/acoes_registro.js";

/*
 * Janela com os títulos a receber que formam um valor dos relatórios de Contábil (Taxa de inadimplência e Condomínio e
 * publicidade a receber). A API devolve { total, valor, ocultos, data_posicao, data } (listarTitulos de
 * services/contabil/taxa_inadimplencia.js).
 */

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** @param empresas [{ filial, nome }]; vazio: texto sem títulos; onde: o valor em que os títulos ocultos entram. */
export async function abrirTitulosReceber({ titulo, subtitulo, url, empresas, vazio, onde }) {
    const $m = janela(titulo, subtitulo);
    let d;
    try {
        d = await consultar(url);
    } catch (r) {
        falhou($m, r);
        return;
    }
    const nomes = new Map((empresas || []).map((e) => [Number(e.filial), e.nome]));
    const situacao = (t) => {
        if (!t.pago_em) return `<span class="badge badge-${t.dias_atraso ? "danger" : "info"}">em aberto</span>`;
        const depois = t.pago_em > d.data_posicao;
        return `<span class="badge badge-light border" title="Pago ${depois ? "depois do fim do mês" : "antes do vencimento"}">pago em ${dataBr(t.pago_em)}</span>`;
    };
    const linhas = d.data.map((t) => `<tr>
        <td><div class="grid-titulo">${escapar(t.cliente_nome || `Cliente ${t.cliente}`)}</div>
            <div class="grid-subtitulo">${escapar(`${t.filial} - ${nomes.get(t.filial) || ""}`)}</div>
            <div class="grid-subtitulo d-md-none">${escapar(t.documento)}${t.parcela ? `/${escapar(t.parcela)}` : ""} · ${escapar(t.competencia)}${t.dias_atraso ? ` · ${t.dias_atraso} ${t.dias_atraso === 1 ? "dia" : "dias"} de atraso` : ""}</div></td>
        <td class="text-nowrap">${escapar(t.documento)}${t.parcela ? `<span class="text-muted">/${escapar(t.parcela)}</span>` : ""}</td>
        <td class="text-nowrap">${escapar(t.competencia)}</td>
        <td class="text-nowrap">${dataBr(t.vencimento)}</td>
        <td class="text-right text-nowrap">${t.dias_atraso ? `${t.dias_atraso} ${t.dias_atraso === 1 ? "dia" : "dias"}` : "—"}</td>
        <td class="text-nowrap">${situacao(t)}</td>
        <td class="text-right"><span class="grid-numero text-nowrap">${valor(t.valor)}</span></td>
    </tr>`);
    const resumo = [
        `<strong>${d.total.toLocaleString("pt-BR")}</strong> ${d.total === 1 ? "título" : "títulos"}`,
        `<strong>${moeda(d.valor)}</strong>`,
        `posição em ${dataBr(d.data_posicao)}`,
    ];
    if (d.total > d.data.length) resumo.push(`mostrando os ${d.data.length.toLocaleString("pt-BR")} mais antigos`);
    const ocultos = d.ocultos
        ? `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle text-info mr-1"></i>${d.ocultos.toLocaleString("pt-BR")} ${d.ocultos === 1 ? "título não aparece" : "títulos não aparecem"} por causa das suas permissões em Recebimentos (só os seus títulos ou do seu departamento); ${d.ocultos === 1 ? "ele entra" : "eles entram"} ${onde}.</div>`
        : "";
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${resumo.join(" · ")}</div>${ocultos}${tabela(
        [["Cliente"], ["Documento"], ["Competência"], ["Vencimento"], ["Atraso", true], ["Situação"], ["Valor", true]],
        linhas,
        vazio,
    )}`);
    // No celular, documento, competência e atraso ficam abaixo do cliente, para o valor caber sem rolar para o lado
    if (linhas.length) $m.find("tr").each((_, tr) => $(tr).children().filter((i) => [1, 2, 4].includes(i)).addClass("d-none d-md-table-cell"));
}
