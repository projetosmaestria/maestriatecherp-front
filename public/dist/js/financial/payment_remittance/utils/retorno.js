import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { escapar, moeda, dataBr, avisarErro, plural } from "./comum.js";

/*
 * Importar retorno (1024.04): o usuário escolhe o arquivo .RET baixado do Internet Banking; o navegador lê o texto
 * (latin1) e envia a POST /pagamento_remessa/retorno { conteudo, nome }. A API atualiza os pagamentos (agendado, pago
 * com baixa automática na conta do convênio, recusado, cancelado) e não processa o mesmo arquivo duas vezes (409).
 */

function lerArquivo(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result || ""));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsText(arquivo, "ISO-8859-1");
    });
}

const lista = (itens, desenhar) => `<ul class="small mb-0 pl-3">${itens.map((x) => `<li>${desenhar(x)}</li>`).join("")}</ul>`;
const titulo = (x) => (x.codigo ? `Título ${escapar(x.codigo)}` : `Pagamento ${escapar(x.seu_numero || "")}`);

function resumo(d) {
    const blocos = [
        ["agendados", "Agendados no banco", "primary", (x) => titulo(x)],
        ["pagos", "Pagos (baixados na conta do convênio)", "success", (x) => `${titulo(x)}${x.baixado === false ? " · <span class=\"text-muted\">já estava baixado</span>" : ""}`],
        ["recusados", "Recusados pelo banco", "danger", (x) => `${titulo(x)}${x.mensagem ? `: ${escapar(x.mensagem)}` : ""}`],
        ["cancelados", "Cancelados", "secondary", (x) => `${titulo(x)}${x.mensagem ? `: ${escapar(x.mensagem)}` : ""}`],
        ["cancelamento_recusado", "Cancelamento recusado pelo banco", "warning", (x) => `${titulo(x)}${x.mensagem ? `: ${escapar(x.mensagem)}` : ""}`],
        ["nao_encontrados", "Não encontrados nas remessas", "warning", (x) => `${escapar(x.seu_numero || "")}${x.valor ? ` · ${moeda(x.valor)}` : ""}`],
        ["erros", "Com erro (baixe manualmente)", "danger", (x) => `${titulo(x)}: ${escapar(x.mensagem || "")}`],
    ];
    const contagem = d.contagem || {};
    return `
        <div class="alert alert-success mb-3"><i class="fas fa-check mr-1"></i>Retorno importado: ${escapar(d.conta_nome || "")} · convênio ${escapar(d.convenio || "")} · arquivo nº ${escapar(d.nsa || "")}${d.data_geracao ? ` · gerado pelo banco em ${dataBr(d.data_geracao)}` : ""}</div>
        <div class="pd-indicadores mb-3">
            ${blocos.slice(0, 4).map(([k, rotulo]) => `<div class="pd-indicador${k === "recusados" && contagem[k] ? " alerta" : ""}"><small>${rotulo.split(" (")[0]}</small><strong>${Number(contagem[k] || (d[k] || []).length)}</strong></div>`).join("")}
        </div>
        ${blocos.filter(([k]) => (d[k] || []).length).map(([k, rotulo, cor, desenhar]) => `
            <h6 class="font-weight-bold mt-3"><span class="badge badge-${cor} mr-1">${d[k].length}</span>${rotulo}</h6>${lista(d[k], desenhar)}`).join("")}
        ${(d.avisos || []).length ? `<h6 class="font-weight-bold mt-3">Avisos da leitura do arquivo</h6>${lista(d.avisos, (a) => escapar(typeof a === "string" ? a : a.mensagem || JSON.stringify(a)))}` : ""}
        ${(d.recusados || []).length ? '<p class="ajuda form-text text-muted small mt-3 mb-0">Os recusados voltam para "Títulos a enviar": corrija o que o banco apontou (cadastro do fornecedor ou boleto) e envie de novo.</p>' : ""}`;
}

/** Abre o modal; aoConcluir() depois de importar (recarrega as grids). */
export function abrirImportarRetorno({ aoConcluir }) {
    const $m = janela("Importar retorno do banco", "Arquivo .RET baixado do Internet Banking do Sicredi (o Sicoob não usa arquivo: a situação vem sozinha)", "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="arquivo_retorno" class="obrigatorio">Arquivo de retorno</label>
            <input type="file" id="arquivo_retorno" class="form-control-file" accept=".ret,.RET,.txt,.TXT">
            <div class="ajuda form-text text-muted small">O retorno diz o que o banco fez com cada pagamento: agendado, pago (o título é baixado sozinho na conta do convênio), recusado (com o motivo) ou cancelado. O mesmo arquivo não é processado duas vezes.</div>
        </div>
        <div id="retorno_resultado"></div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_importar_retorno"><i class="fas fa-file-import mr-1"></i>Importar</button>');
    $m.on("click", "#btn_importar_retorno", async function () {
        const arquivo = $m.find("#arquivo_retorno")[0].files[0];
        if (!arquivo) {
            $m.find("#arquivo_retorno").addClass("is-invalid").trigger("focus");
            return toastr["warning"]("Escolha o arquivo de retorno (.RET).");
        }
        $m.find("#arquivo_retorno").removeClass("is-invalid");
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Importando...');
        let conteudo = "";
        try { conteudo = await lerArquivo(arquivo); } catch (e) { conteudo = ""; }
        const r = conteudo ? await api_requisicao("POST", "/pagamento_remessa/retorno", { conteudo, nome: arquivo.name }) : { ok: false, status: 422, mensagem: "Não foi possível ler o arquivo escolhido." };
        $b.prop("disabled", false).html('<i class="fas fa-file-import mr-1"></i>Importar');
        if (!r.ok) return avisarErro(r, "Não foi possível importar o retorno");
        $m.find("#retorno_resultado").html(resumo(r.dados || {}));
        $m.find("#arquivo_retorno").val("");
        const c = r.dados && r.dados.contagem ? r.dados.contagem : {};
        toastr["success"](`Retorno importado: ${plural(c.pagos || 0, "pago", "pagos")}, ${plural(c.recusados || 0, "recusado", "recusados")}.`);
        if (aoConcluir) aoConcluir();
    });
    $m.on("shown.bs.modal", () => $m.find("#arquivo_retorno").trigger("focus"));
}
