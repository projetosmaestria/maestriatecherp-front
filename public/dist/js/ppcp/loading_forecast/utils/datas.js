import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "./listagem.js";

/*
 * PPCP > Previsão de carregamento: edição direta do survey (cabeçalho do pedido) e da data programada (item), com o
 * histórico simplificado (prazo original, quantas vezes mudou, por quem, de/para). Editor e histórico em um Swal leve.
 * API: GET /previsao_carregamento/historico_datas, PUT /previsao_carregamento/survey e /data_programada.
 * Permissões conferidas na API (1023.03 survey, 424.03 data programada); sem elas o botão tem data-sem-permissao
 * e o clique mostra o "Acesso Negado" do template, sem chegar aqui.
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (d) => (d ? `${dataBr(d)} ${String(d).slice(11, 16)}` : "");
const semData = (d) => dataBr(d) || "sem data";

async function lerHistorico(params) {
    const r = await api_requisicao("GET", "/previsao_carregamento/historico_datas?" + new URLSearchParams(params));
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível abrir o histórico");
        return null;
    }
    return r.dados;
}

/** Resumo e lista do histórico: "Prazo original", "Alterado N vezes" e cada alteração (data e hora · usuário · de/para). */
function htmlHistorico(h, { lista = true, resumo: comResumo = true } = {}) {
    const vezes = Number(h.vezes || 0);
    const resumo = `
        <div class="d-flex flex-wrap justify-content-between small mb-2" style="gap:.25rem 1rem">
            <span>Prazo original: <strong>${escapar(semData(h.original))}</strong></span>
            <span class="text-muted">${vezes ? `Alterado ${vezes} ${vezes === 1 ? "vez" : "vezes"}` : "Nunca alterado"}</span>
        </div>`;
    if (!lista) return resumo;
    const inicio = comResumo ? resumo : "";
    const itens = (h.alteracoes || []).map((a) => `
        <li class="list-group-item px-2 py-1 small">
            <span class="text-muted">${escapar(dataHoraBr(a.data_hora))}</span> · <strong>${escapar(a.usuario || "—")}</strong>
            · de ${escapar(semData(a.de))} para <strong>${escapar(semData(a.para))}</strong>
            ${a.registros && a.registros.length > 1 ? `<span class="text-muted">(OPs ${escapar(a.registros.join(", "))})</span>` : ""}
        </li>`).join("");
    return inicio + (itens ? `<ul class="list-group text-left mb-0">${itens}</ul>` : '<p class="small text-muted mb-0">Nenhuma alteração registrada desde que a tela passou a guardar o histórico.</p>');
}

/** Janela só com o histórico (ícone ao lado da data). */
export async function mostrarHistorico({ campo, pedido, produto, titulo }) {
    const h = await lerHistorico(campo === "survey" ? { campo, pedido } : { campo, pedido, produto });
    if (!h) return;
    Swal.fire({
        title: titulo,
        html: `<div class="text-left">${campo === "survey" && h.projeto ? `<p class="small text-muted mb-2">Projeto (obra): ${escapar(h.projeto)}</p>` : ""}${htmlHistorico(h)}</div>`,
        confirmButtonText: "Fechar",
        confirmButtonColor: "#06afa8",
    });
}

/** Editor da data: campo de data, "Salvar" e o link "Histórico" (abre a lista na própria janela). */
async function abrirEditor({ titulo, subtitulo, h, valor, aviso = "", podeSalvar = true, permitirLimpar = false, gravar }) {
    const id = "pc_editor_data";
    const resultado = await Swal.fire({
        title: titulo,
        html: `
            <div class="text-left">
                ${subtitulo ? `<p class="small text-muted mb-2">${subtitulo}</p>` : ""}
                <label for="${id}" class="small mb-1">Nova data</label>
                <input type="date" id="${id}" class="form-control mb-2" value="${escapar(valor || "")}"${podeSalvar ? "" : " disabled"}>
                ${aviso}
                ${htmlHistorico(h, { lista: false })}
                <a href="#" class="small pc-editor-historico"><i class="fas fa-history mr-1"></i>Histórico</a>
                <div class="pc-editor-lista mt-2" hidden>${htmlHistorico(h, { resumo: false })}</div>
            </div>`,
        showCancelButton: true,
        showConfirmButton: podeSalvar,
        showDenyButton: podeSalvar && permitirLimpar,
        confirmButtonText: "Salvar",
        denyButtonText: "Limpar a data",
        cancelButtonText: podeSalvar ? "Cancelar" : "Fechar",
        confirmButtonColor: "#1e1d3f",
        reverseButtons: true,
        focusConfirm: false,
        didOpen: (janela) => {
            const campo = janela.querySelector("#" + id);
            if (campo && !campo.disabled) campo.focus();
            janela.querySelector(".pc-editor-historico").addEventListener("click", (e) => {
                e.preventDefault();
                const lista = janela.querySelector(".pc-editor-lista");
                lista.hidden = !lista.hidden;
            });
        },
        preConfirm: () => {
            const data = document.getElementById(id).value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
                Swal.showValidationMessage("Informe a data.");
                return false;
            }
            return data;
        },
    });
    if (resultado.isConfirmed) return gravar(resultado.value);
    if (resultado.isDenied) return gravar("");
    return false;
}

/** Survey do pedido: grava DATA_SURVEY do projeto do pedido. Devolve true quando gravou. */
export async function editarSurvey(pedido) {
    if (!pedido.projeto_id) {
        Swal.fire({
            icon: "info",
            title: "Pedido sem projeto",
            text: "O survey é gravado no projeto (obra) do pedido. Vincule um projeto ao pedido para informar a data do survey.",
            confirmButtonColor: "#06afa8",
        });
        return false;
    }
    const h = await lerHistorico({ campo: "survey", pedido: pedido.pedido });
    if (!h) return false;
    return abrirEditor({
        titulo: "Survey",
        subtitulo: `Pedido <strong>${escapar(pedido.pedido_numero)}</strong> · projeto ${escapar(h.projeto || pedido.projeto || "")}<br>A data fica no cadastro do projeto (obra) e vale para todos os pedidos dele.`,
        h,
        valor: h.atual || pedido.data_survey,
        permitirLimpar: Boolean(h.atual || pedido.data_survey),
        gravar: async (data) => {
            const r = await api_requisicao("PUT", "/previsao_carregamento/survey", { pedido: pedido.pedido, data });
            if (!r.ok) {
                await avisarErroApi(r, "Não foi possível gravar o survey");
                return false;
            }
            toastr.success(data ? `Survey gravado: ${dataBr(data)}.` : "Survey limpo: o projeto fica com o survey pendente.");
            return true;
        },
    });
}

/** Data programada do item: grava a previsão de todas as OPs do item. Devolve true quando gravou. */
export async function editarDataProgramada(pedido, item) {
    if (!Number(item.ops)) {
        Swal.fire({
            icon: "info",
            title: "Item sem ordem de produção",
            text: "A data programada vem da previsão das ordens de produção do item. Gere a OP do item para programá-lo.",
            confirmButtonColor: "#06afa8",
        });
        return false;
    }
    const h = await lerHistorico({ campo: "programada", pedido: pedido.pedido, produto: item.produto });
    if (!h) return false;
    const ops = h.ops || [];
    const encerradas = ops.filter((o) => o.encerrada).map((o) => o.op);
    const opsTexto = (lista) => `${lista.length === 1 ? "OP" : "OPs"} ${lista.join(", ")}`;
    const aviso = encerradas.length
        ? `<div class="alert alert-warning small py-2 mb-2"><i class="fas fa-lock mr-1"></i>${escapar(opsTexto(encerradas))} ${encerradas.length === 1 ? "está encerrada" : "estão encerradas"}: a data programada deste item não pode ser alterada.</div>`
        : `<p class="small mb-2"><i class="fas fa-industry mr-1 text-muted"></i>Vai mudar a previsão de ${ops.length === 1 ? "1 ordem de produção" : `${ops.length} ordens de produção`}: <strong>${escapar(ops.map((o) => `${o.op} (hoje ${semData(o.previsao)})`).join(", "))}</strong></p>`;
    return abrirEditor({
        titulo: "Data programada",
        subtitulo: `Pedido <strong>${escapar(pedido.pedido_numero)}</strong> · item ${escapar(item.sequencia)} · ${escapar(item.descricao || "")}`,
        h,
        valor: h.atual || item.data_programada,
        aviso,
        podeSalvar: !encerradas.length,
        gravar: async (data) => {
            const r = await api_requisicao("PUT", "/previsao_carregamento/data_programada", { pedido: pedido.pedido, produto: item.produto, data });
            if (!r.ok) {
                await avisarErroApi(r, "Não foi possível gravar a data programada");
                return false;
            }
            const n = (r.dados && r.dados.alteradas || []).length;
            toastr.success(n ? `Data programada gravada em ${n === 1 ? "1 OP" : `${n} OPs`}: ${dataBr(data)}.` : "A data programada já era esta: nada mudou.");
            return n > 0;
        },
    });
}
