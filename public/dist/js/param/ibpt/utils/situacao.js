import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela, tabela, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Tabela IBPT que está valendo (GET /ibpt/situacao): vigência, UF e versão no topo da tela, e a janela com as últimas
 * importações feitas no Maestria ERP (GET /ibpt/importacoes).
 */

const CORES = { VIGENTE: "success", A_VENCER: "warning", FUTURA: "info", VENCIDA: "danger", SEM_VIGENCIA: "secondary", SEM_REGISTRO: "secondary", VAZIA: "danger" };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const vigencia = (i) => (i.vigencia_inicio ? `${dataBr(i.vigencia_inicio)} a ${dataBr(i.vigencia_fim)}` : i.vigencia_fim ? `até ${dataBr(i.vigencia_fim)}` : "não informada");

function orientacao(s) {
    const { importacao: i } = s;
    if (s.situacao === "VAZIA") return "Nenhum item cadastrado: importe a tabela da sua UF.";
    if (s.trocada_fora) return "A tabela foi trocada no SAX desktop depois da última importação daqui, e por isso a vigência não é conhecida. Importe a tabela atual para registrar.";
    if (!i) return "Esta tabela não foi importada pelo Maestria ERP, e por isso a vigência não é conhecida. Os percentuais podem estar desatualizados.";
    if (s.situacao === "VENCIDA") return "As notas continuam usando estes percentuais. Baixe a tabela nova no site do IBPT e importe.";
    if (s.situacao === "A_VENCER") return i.dias === 0 ? "Vence hoje." : `Vence em ${i.dias} ${i.dias === 1 ? "dia" : "dias"}.`;
    return "";
}

export async function carregarSituacao() {
    const $area = $("#situacao_tabela");
    const r = await api_requisicao("GET", "/ibpt/situacao", null, { silencioso: true });
    if (!r.ok) {
        $area.html(`<span class="text-muted">${escapar(r.status === 409 ? r.mensagem : "Não foi possível consultar a vigência da tabela agora.")}</span>`);
        return;
    }
    const s = r.dados;
    const i = s.importacao;
    const partes = i ? [`<strong>${escapar(i.uf)}${i.versao ? ` · versão ${escapar(i.versao)}` : ""}</strong>`, `Vigência: ${escapar(vigencia(i))}`, `Importada em ${escapar(dataBr(i.data))} por ${escapar(i.usuario)}`] : [];
    partes.push(`${numero(s.ncm)} NCM, ${numero(s.nbs)} NBS e ${numero(s.servicos)} serviços`);
    const aviso = orientacao(s);
    $area.html(`
        <div class="d-flex flex-wrap align-items-center" style="gap:.35rem 1rem">
            <span class="badge badge-${CORES[s.situacao] || "secondary"}" id="selo_situacao">${escapar(s.situacao_texto)}</span>
            ${partes.map((p) => `<span>${p}</span>`).join("")}
        </div>
        ${aviso ? `<div class="grid-subtitulo mt-1">${escapar(aviso)}</div>` : ""}`);
}

export async function abrirImportacoes() {
    const r = await api_requisicao("GET", "/ibpt/importacoes");
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar as importações");
    const $m = janela("Importações da Tabela IBPT", "As 20 últimas feitas no Maestria ERP", "modal-lg");
    $m.find(".modal-body").html(tabela([["Data"], ["UF e versão"], ["Vigência"], ["Itens", true], ["Arquivo"]],
        r.dados.data.map((i) => `<tr>
            <td><div class="text-nowrap">${escapar(dataBr(i.data))}</div><div class="grid-subtitulo">${escapar(i.usuario)}</div></td>
            <td>${escapar(i.uf)}${i.versao ? `<div class="grid-subtitulo">${escapar(i.versao)}</div>` : ""}</td>
            <td>${escapar(vigencia(i))}</td>
            <td class="text-right grid-numero">${numero(i.ncm + i.nbs + i.servicos)}</td>
            <td class="grid-quebra">${escapar(i.arquivo)}</td>
        </tr>`), "Nenhuma importação feita no Maestria ERP."));
}
