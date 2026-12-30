import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Entrega da expedição (Alterar situação para... > Entregue, com o TForm_ExpedicoesPendentes do desktop): mostra as notas
 * que já têm a entrega informada no rastreio e as pendentes; as pendentes marcadas recebem a data da entrega ("Entregar
 * todos"); as que continuarem sem entrega saem da expedição, com a confirmação do usuário. Modal em
 * app/Views/general/expeditions/modal_entrega.php. A API (POST /expedicoes/:id/entregar) confere tudo de novo.
 */

const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

let estado = null; // { codigo, pendentes, entregues, resolver }

const marcadas = () => $("#entrega_pendentes .marca-entregue:checked").toArray().map((el) => Number(el.value));

function atualizar() {
    const restantes = estado.pendentes.length - marcadas().length;
    $("#entrega_marcar_todas").prop("checked", estado.pendentes.length > 0 && restantes === 0);
    $("#entrega_grupo_data").toggle(estado.pendentes.length > 0);
    $("#entrega_aviso_pendentes").toggleClass("d-none", restantes === 0);
    $("#entrega_texto_retirar").text(`Retirar da expedição ${restantes === 1 ? "a nota que continua" : `as ${restantes} notas que continuam`} sem entrega. Uma nova expedição deverá ser feita com ${restantes === 1 ? "ela" : "elas"}.`);
}

function desenhar(d) {
    const linhaEntregue = (n) => `<tr><td class="grid-numero">${escapar(n.numero)}</td><td>${dataBr(n.emissao)}</td><td>${dataBr(n.entrega)}</td><td>${escapar(n.cliente)}</td><td class="text-right grid-numero">${moeda(n.total)}</td></tr>`;
    const linhaPendente = (n) => `<tr>
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-entregue" id="ent_${n.codigo}" value="${n.codigo}"><label class="custom-control-label" for="ent_${n.codigo}"><span class="sr-only">Nota ${escapar(n.numero)} entregue</span></label></div></td>
        <td class="grid-numero">${escapar(n.numero)}</td><td>${dataBr(n.emissao)}</td><td>${escapar(n.cliente)}</td><td class="text-right grid-numero">${moeda(n.total)}</td></tr>`;
    $("#titulo_entrega").text(`Marcar a expedição ${d.expedicao.codigo} como entregue`);
    $("#entrega_resumo").html(`Responsável: <b>${escapar(d.expedicao.texto_responsavel)}</b>${d.expedicao.texto_transportadora ? ` · Transportadora: <b>${escapar(d.expedicao.texto_transportadora)}</b>` : ""}`);
    $("#entrega_qtd_entregues").text(d.entregues.length);
    $("#entrega_qtd_pendentes").text(d.pendentes.length);
    $("#entrega_entregues").html(d.entregues.length ? d.entregues.map(linhaEntregue).join("") : '<tr><td colspan="5" class="text-muted small">Nenhuma nota com a entrega informada.</td></tr>');
    $("#entrega_pendentes").html(d.pendentes.length ? d.pendentes.map(linhaPendente).join("") : '<tr><td colspan="5" class="text-muted small">Nenhuma nota pendente.</td></tr>');
    $("#entrega_data").val(hojeIso()).attr("max", hojeIso());
    $("#entrega_retirar").prop("checked", false);
    atualizar();
}

async function confirmar() {
    const notas = marcadas();
    const data = $("#entrega_data").val();
    const restantes = estado.pendentes.length - notas.length;
    if (notas.length && !data) { toastr["warning"]("Informe a data da entrega das notas marcadas."); $("#entrega_data").trigger("focus"); return; }
    if (!estado.entregues.length && !notas.length) { toastr["warning"]("Nenhuma nota tem a entrega informada: marque as notas entregues e informe a data."); return; }
    if (restantes > 0 && !$("#entrega_retirar").is(":checked")) { toastr["warning"]("Confirme a retirada das notas sem entrega para finalizar."); $("#entrega_retirar").trigger("focus"); return; }
    const $b = $("#btn_confirmar_entrega").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = await api_requisicao("POST", `/expedicoes/${estado.codigo}/entregar`, { data_entrega: notas.length ? data : "", entregar_notas: notas, retirar_pendentes: restantes > 0 });
    $b.prop("disabled", false).html('<i class="fas fa-truck-loading mr-1"></i> Marcar como entregue');
    if (!r.ok) { avisarErroApi(r, "Não foi possível marcar a expedição como entregue"); return; }
    toastr["success"](r.dados.message, "Sucesso");
    const resolver = estado.resolver;
    estado.resolver = null;
    $("#modal_entrega").modal("hide");
    resolver(true);
}

let ligado = false;
function ligar() {
    if (ligado) return;
    ligado = true;
    $("#entrega_pendentes").on("change", ".marca-entregue", atualizar);
    $("#entrega_marcar_todas").on("change", function () { $("#entrega_pendentes .marca-entregue").prop("checked", $(this).is(":checked")); atualizar(); });
    $("#btn_confirmar_entrega").on("click", confirmar);
    $("#modal_entrega").on("hidden.bs.modal", () => { if (estado && estado.resolver) { estado.resolver(false); estado.resolver = null; } });
}

/** Abre a entrega da expedição `r`. Devolve Promise<boolean>: true quando a expedição foi marcada como entregue. */
export async function abrirEntrega(r) {
    if ($(".tela").first().is("[data-aviso-entregar]")) return false; // sem 356.06: o clique já mostrou o aviso
    const resposta = await api_requisicao("GET", `/expedicoes/${r.codigo}/entrega`);
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível carregar as notas da expedição"); return false; }
    const d = resposta.dados;
    if (d.separar_caixas) {
        await Swal.fire({ icon: "info", title: "Separe as caixas", text: `Você deve separar as caixas para alterar a situação dessa expedição: falta(m) ${d.caixas.pendentes} de ${d.caixas.total}. A separação de caixas é feita no SAX desktop.` });
        return false;
    }
    ligar();
    return new Promise((resolver) => {
        estado = { codigo: r.codigo, pendentes: d.pendentes, entregues: d.entregues, resolver };
        desenhar(d);
        // Parâmetro "Separar as caixas antes da entrega" ligado, mas nenhuma nota tem caixa: a entrega é liberada com o aviso
        $("#entrega_sem_caixas").toggleClass("d-none", !(d.caixas && d.caixas.exige && !d.caixas.total));
        $("#modal_entrega").modal("show");
    });
}
