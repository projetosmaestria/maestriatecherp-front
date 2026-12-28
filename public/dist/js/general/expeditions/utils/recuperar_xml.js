import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, janela } from "../../../helpers/acoes_registro.js";

/*
 * Recuperar o XML de todas as notas da expedição (033.20): chama a recuperação do Gerenciador de faturamentos
 * (POST /faturamentos/:id/recuperar_xml) uma nota por vez e mostra o resultado de cada uma. Fechar a janela para depois da
 * nota em andamento. A API confere a permissão, a empresa liberada e se o XML é o que a SEFAZ autorizou.
 */

const SITUACOES = {
    espera: ["badge-light border", "Na fila"], andamento: ["badge-info", "Procurando…"], gravado: ["badge-success", "Recuperado"],
    guardado: ["badge-secondary", "Já guardado"], falha: ["badge-warning", "Não recuperado"],
};
const selo = (s) => `<span class="badge ${SITUACOES[s][0]}">${SITUACOES[s][1]}</span>`;

function resultado(r) {
    if (r.ok) return { situacao: r.dados.gravado ? "gravado" : "guardado", texto: r.dados.mensagem || "" };
    // A mensagem do 403 vem com o caminho da permissão em HTML
    const texto = r.status === 403 ? $("<div>").html(r.mensagem || "").text() : r.mensagem;
    return { situacao: "falha", texto: texto || "Não foi possível consultar agora. Tente novamente." };
}

export async function recuperarXmls(codigo, notas) {
    const $m = janela("Recuperar XML das notas", `Expedição ${escapar(codigo)} · ${notas.length} nota(s)`, "modal-lg");
    let aberta = true;
    $m.on("hidden.bs.modal", () => { aberta = false; });
    $m.find(".modal-body").html(`
        <p class="mb-2" role="status" aria-live="polite" data-resumo></p>
        <div class="progress mb-3" style="height:.5rem"><div class="progress-bar" role="progressbar" style="width:0" aria-label="Notas conferidas" aria-valuemin="0" aria-valuemax="${notas.length}" aria-valuenow="0"></div></div>
        <ul class="list-group list-group-flush">${notas.map((n) => `
            <li class="list-group-item px-0 py-2" data-nota="${escapar(n.codigo)}">
                <div class="d-flex justify-content-between align-items-start" style="gap:.5rem"><div><b class="grid-numero">${escapar(n.numero)}</b> <span class="text-muted small">${escapar(n.cliente)}</span></div><div class="text-nowrap" data-selo>${selo("espera")}</div></div>
                <div class="small text-muted" data-texto></div>
            </li>`).join("")}</ul>`);
    const total = { gravado: 0, guardado: 0, falha: 0 };
    const $resumo = $m.find("[data-resumo]");
    for (let i = 0; i < notas.length && aberta; i += 1) {
        const $linha = $m.find(`[data-nota="${Number(notas[i].codigo)}"]`);
        $resumo.text(`Procurando o XML da nota ${i + 1} de ${notas.length}. Se fechar a janela, as próximas não são procuradas.`);
        $linha.find("[data-selo]").html(selo("andamento"));
        // Uma de cada vez: a consulta no emissor fiscal é lenta e não aceita várias da mesma empresa juntas
        const { situacao, texto } = resultado(await api_requisicao("POST", `/faturamentos/${notas[i].codigo}/recuperar_xml`, {}));
        total[situacao] += 1;
        $linha.find("[data-selo]").html(selo(situacao));
        $linha.find("[data-texto]").text(texto);
        $m.find(".progress-bar").css("width", `${((i + 1) / notas.length) * 100}%`).attr("aria-valuenow", i + 1);
    }
    if (!aberta) {
        toastr["info"](`Recuperação interrompida: ${total.gravado} XML(s) recuperado(s) antes de fechar.`);
        return;
    }
    $resumo.html(`<b>Concluído:</b> ${total.gravado} recuperado(s), ${total.guardado} já guardado(s) e ${total.falha} não recuperado(s).${total.falha
        ? " Para anexar o arquivo original, use Mais ações > Recuperar XML da nota em Faturamentos." : ""}`);
}
