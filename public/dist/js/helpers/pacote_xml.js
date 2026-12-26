import { consultarApi } from "./api/consulta.js";
import { escapar, janela } from "./acoes_registro.js";

/*
 * Pacote do mês: janela para gerar o .zip com todos os XML de uma empresa no mês (API /pacote_xml). O arquivo é gerado em
 * segundo plano e o sino avisa. Usada na tela inicial do Contábil e na Exportação em lote.
 *   abrirPacoteXml({ empresas: [{ codigo, texto }], filial, mes: "AAAA-MM" })
 */

const p2 = (n) => String(n).padStart(2, "0");
const mesDe = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
const mesBr = (m) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;
const quando = (v) => { const [d, h] = String(v || "").split(" "); return `${d.split("-").reverse().join("/")}${h ? ` às ${h}` : ""}`; };
const ENVIOS = { NAO_ENVIAR: "desligado", AVISO_SINO: "aviso no sino", EMAIL: "por e-mail" };
const SITUACOES = {
    PROCESSANDO: ["Em andamento", "badge-info"], CONCLUIDO: ["Feito", "badge-success"], ERRO: ["Falhou", "badge-danger"], INTERROMPIDO: ["Interrompido", "badge-warning"],
};
const CAMINHO = "Parâmetros e Configurações > Empresas > Parâmetros da empresa > Contábil: pacote de XML do contador";

function textoEnvio(e) {
    if (!e.disponivel) return "O envio automático ainda não está disponível nesta instalação.";
    if (e.envio === "NAO_ENVIAR") return `Envio automático ao contador: <b>desligado</b>. Para ligar: ${escapar(CAMINHO)}.`;
    const para = e.envio !== "EMAIL" ? "" : e.destinatarios.length ? ` para ${escapar(e.destinatarios.join(", "))}` : ', mas <b class="text-danger">sem nenhum e-mail informado</b>';
    return `Envio automático ao contador: <b>${ENVIOS[e.envio]}</b>${para}, no dia ${Number(e.dia)} de cada mês, com o mês anterior. Para mudar: ${escapar(CAMINHO)}.`;
}

function linhaEnvio(x) {
    const [nome, cor] = SITUACOES[x.situacao] || [x.situacao, "badge-light"];
    const detalhe = [x.tipo === "EMAIL" ? x.destinatarios : "Aviso no sino", x.tipo === "EMAIL" && x.situacao === "CONCLUIDO" && x.anexado === "N" ? "sem anexo" : "", Number(x.faltantes) ? `${Number(x.faltantes)} sem o XML` : "", x.mensagem].filter(Boolean).join(" · ");
    return `<li class="mb-1"><b>${mesBr(x.mes)}</b> <span class="badge ${cor}">${escapar(nome)}</span> ${escapar(quando(x.data))}<div class="grid-subtitulo">${escapar(detalhe)}</div></li>`;
}

export function abrirPacoteXml({ empresas = [], filial = "", mes = "" }) {
    if (!empresas.length) {
        Swal.fire({ icon: "info", title: "Nenhuma empresa liberada", text: "Peça a um supervisor a liberação em Colaboradores > Liberação de filial.", confirmButtonColor: "#1e1d3f" });
        return;
    }
    const h = new Date();
    const atual = mesDe(h);
    const $m = janela("Pacote do mês", "Todos os XML da empresa no mês, num arquivo .zip", "modal-lg");
    $m.find(".modal-body").html(`
        <form id="pacote_form" onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-sm-8"><label for="pacote_filial">Empresa</label>
                    <select id="pacote_filial" class="custom-select">${empresas.map((e) => `<option value="${Number(e.codigo)}">${escapar(e.texto)}</option>`).join("")}</select></div>
                <div class="form-group col-sm-4"><label for="pacote_mes">Mês</label><input type="month" id="pacote_mes" class="form-control" min="2000-01" max="${atual}"></div>
            </div>
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="pacote_recebidas">
                <label class="custom-control-label" for="pacote_recebidas">Incluir as notas recebidas de fornecedores</label>
                <div class="ajuda">Vão numa pasta separada, só com os XML que já estão no Maestria ERP.</div>
            </div>
            <p id="pacote_andamento" class="alert alert-warning py-2 mb-2 d-none"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>Este mês ainda não terminou: o pacote sai só com o que foi emitido até agora.</p>
            <p class="ajuda">O pacote traz os documentos separados por tipo, os cancelamentos, as cartas de correção, as inutilizações e uma planilha com tudo o que entrou e o que faltou.</p>
        </form>
        <hr><div id="pacote_envio" class="small" aria-live="polite"></div>`);
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="pacote_gerar"><i class="fas fa-file-archive mr-1" aria-hidden="true"></i> Gerar pacote</button>');

    const $filial = $m.find("#pacote_filial");
    const $mes = $m.find("#pacote_mes");
    if (filial && empresas.some((e) => String(e.codigo) === String(filial))) $filial.val(String(filial));
    $mes.val(mes && mes <= atual ? mes : mesDe(new Date(h.getFullYear(), h.getMonth() - 1, 1)));

    let pedido = 0;
    async function mostrarEnvio() {
        const meu = ++pedido;
        const $e = $m.find("#pacote_envio").html('<span class="text-muted">Consultando o envio automático…</span>');
        const r = await consultarApi(`/pacote_xml?filial=${encodeURIComponent($filial.val())}`);
        if (meu !== pedido) return;
        if (!r.ok) { $e.text("Não foi possível consultar o envio automático."); return; }
        $e.html(`<p class="mb-2">${textoEnvio(r.dados)}</p>${r.dados.envios.length ? `<b>Últimos envios</b><ul class="list-unstyled mb-0 mt-1">${r.dados.envios.map(linhaEnvio).join("")}</ul>` : ""}`);
    }
    const mostrarAndamento = () => $m.find("#pacote_andamento").toggleClass("d-none", $mes.val() !== atual);
    $filial.on("change", mostrarEnvio);
    $mes.on("change input", mostrarAndamento);
    mostrarAndamento();
    mostrarEnvio();

    $m.find("#pacote_gerar").on("click", async function () {
        if (!/^\d{4}-\d{2}$/.test($mes.val()) || $mes.val() > atual) {
            Swal.fire({ icon: "warning", title: "Escolha o mês", text: "Informe um mês que já começou.", confirmButtonColor: "#1e1d3f" });
            return;
        }
        const $b = $(this).prop("disabled", true);
        const ajax = { "X-Requested-With": "XMLHttpRequest" };
        let resposta = null;
        try {
            resposta = await fetch(`${window.base_url}/general/batch_export/pacote`, {
                method: "POST", headers: { ...ajax, "Content-Type": "application/json" },
                body: JSON.stringify({ filial: Number($filial.val()), mes: $mes.val(), recebidas: $m.find("#pacote_recebidas").is(":checked"), empresa: $filial.find("option:selected").text() }),
            });
        } catch (e) { resposta = null; }
        const dados = resposta ? await resposta.json().catch(() => null) : null;
        if (!resposta || !resposta.ok || !dados || !dados.id) {
            $b.prop("disabled", false);
            Swal.fire({ icon: "error", title: "Não foi possível iniciar", html: (dados && dados.message) || "Tente novamente em instantes.", confirmButtonColor: "#1e1d3f" });
            return;
        }
        // keepalive: a geração continua mesmo que o usuário saia da página
        fetch(`${window.base_url}/general/batch_export/pacote/processar/${dados.id}`, { method: "POST", keepalive: true, headers: ajax })
            .catch(() => null)
            .finally(() => window.atualizarNotificacoes && window.atualizarNotificacoes());
        if (window.atualizarNotificacoes) window.atualizarNotificacoes();
        $m.modal("hide");
        Swal.fire({ icon: "success", title: "Pacote em preparação", text: "Pode continuar usando o Maestria ERP. O sino, no alto da tela, avisa quando o arquivo estiver pronto para baixar.", confirmButtonColor: "#1e1d3f" });
    });
}
