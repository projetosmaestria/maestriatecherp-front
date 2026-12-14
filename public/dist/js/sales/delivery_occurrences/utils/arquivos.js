import { escapar, listaPaginada, cartao } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { dataHoraBr } from "./listagem.js";

/*
 * Arquivos OCOREN importados (GET /ocorrencias_entrega/arquivos, 486.02): quem importou, quando, as contagens e os
 * erros de cada linha que não foi lida. "Ver as ocorrências" filtra a grid pelo arquivo.
 */

const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const cnpj = (t) => { const d = String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return d.length === 14 ? d.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d; }; // CNPJ alfanumérico: letras ficam

function desenhar(a) {
    const erros = Array.isArray(a.erros) ? a.erros : [];
    // [singular, plural, quantidade]; aplicadas e pendentes são as de agora (mudam ao vincular ou reprocessar)
    const contagens = [
        ["ocorrência", "ocorrências", a.qtd_ocorrencias], ["aplicada", "aplicadas", a.qtd_aplicadas], ["pendente", "pendentes", a.qtd_pendentes],
        ["repetida", "repetidas", a.qtd_repetidas], ["de empresa não liberada", "de empresa não liberada", a.qtd_ignoradas], ["linha com erro", "linhas com erro", a.qtd_erros],
    ].filter(([, , v]) => Number(v)).map(([um, varios, v]) => `<span class="badge badge-light border mr-1">${numero(v)} ${Number(v) === 1 ? um : varios}</span>`).join("");
    const topo = `<span><strong>${escapar(a.nome)}</strong> <span class="grid-subtitulo">nº ${escapar(a.id)} · OCOREN ${escapar(a.layout)}</span></span>
        <button type="button" class="btn btn-sm btn-light border" data-filtrar-arquivo="${escapar(a.id)}" data-nome="${escapar(a.nome)}"><i class="fas fa-filter mr-1"></i>Ver as ocorrências</button>`;
    const corpo = `
        <div class="grid-subtitulo">${escapar(a.transportadora_nome || "")}${a.transportadora_cnpj ? ` · ${escapar(cnpj(a.transportadora_cnpj))}` : ""}</div>
        <div class="grid-subtitulo">Importado em ${escapar(dataHoraBr(a.importado_em))}${a.usuario_nome ? ` por ${escapar(a.usuario_nome)}` : ""}${a.data_arquivo ? ` · arquivo gerado em ${escapar(dataHoraBr(a.data_arquivo))}` : ""}</div>
        <div class="mt-1">${contagens}</div>
        ${erros.length ? `<details class="mt-1"><summary class="small text-warning">Erros por linha (${numero(erros.length)})</summary>
            <ul class="small mb-0 pl-3">${erros.slice(0, 100).map((e) => `<li>Linha ${escapar(e.linha)}: ${escapar(e.mensagem)}</li>`).join("")}</ul></details>` : ""}`;
    return cartao(topo, corpo);
}

export function abrirArquivos(filtrar) {
    const aviso = avisoPermissao("consultar");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    const { $m } = listaPaginada({
        titulo: "Arquivos importados",
        subtitulo: "Arquivos OCOREN das transportadoras, do mais recente ao mais antigo",
        url: "/ocorrencias_entrega/arquivos",
        desenhar,
        vazio: "Nenhum arquivo importado no período.",
        filtros: `<div class="form-row mb-2">
            <div class="col-6 col-md-3"><label class="small mb-0" for="oe_arq_de">Importados de</label><input type="date" class="form-control form-control-sm ac-filtro" id="oe_arq_de"></div>
            <div class="col-6 col-md-3"><label class="small mb-0" for="oe_arq_ate">até</label><input type="date" class="form-control form-control-sm ac-filtro" id="oe_arq_ate"></div>
        </div>`,
        params: () => ({ data_inicial: $("#oe_arq_de").val() || "", data_final: $("#oe_arq_ate").val() || "" }),
        resumo: (d) => `${numero(d.total)} arquivo${Number(d.total) === 1 ? "" : "s"}`,
    });
    $m.on("click", "[data-filtrar-arquivo]", function () {
        filtrar({ arquivo: $(this).data("filtrar-arquivo"), rotulo: `arquivo ${$(this).data("nome")}` });
        $m.modal("hide");
    });
}
