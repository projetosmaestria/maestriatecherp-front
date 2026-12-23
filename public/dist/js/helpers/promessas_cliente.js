import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { escapar, dataBr, base, janela, consultar, falhou, cartao } from "./acoes_registro.js";

/*
 * Janela "Promessas do cliente", igual em Clientes, Recebimentos e Cobranças (uFrmPromessaCliente do SAX desktop):
 *
 *   abrirPromessas({ codigo, nome }, aoAlterar)
 *
 * Mostra as promessas de pagamento do cliente (001.30), com inclusão (001.31) e exclusão (001.32), e, só para leitura,
 * as anotadas nos históricos de cobrança dos títulos dele (102.06). Não há alteração: exclui e inclui de novo. A
 * promessa que vale para o cliente é a de data maior. API: /cliente/:id/promessas.
 */

const hoje = () => new Date().toLocaleDateString("sv-SE");
const selo = (p) => (p.vencida ? '<span class="badge badge-danger align-self-start">Vencida</span>' : "");

export function abrirPromessas(cliente, aoAlterar = () => {}) {
    if (!cliente || !cliente.codigo) return toastr["info"]("Este título não tem cliente.");
    const url = `/cliente/${encodeURIComponent(cliente.codigo)}/promessas`;
    const $m = janela("Promessas do cliente", escapar(cliente.nome || `Cliente ${cliente.codigo}`), "modal-lg");

    const formulario = (d) => (d.pode_incluir
        ? `<form id="pc_form" novalidate>
            <div class="form-row">
                <div class="form-group col-md-4">
                    <label for="pc_data" class="obrigatorio">Data prometida</label>
                    <input type="date" id="pc_data" class="form-control" min="${hoje()}">
                </div>
                <div class="form-group col-md-8">
                    <label for="pc_descricao" class="obrigatorio">Descrição</label>
                    <textarea id="pc_descricao" class="form-control" rows="2" maxlength="5000" placeholder="Ex.: Vai pagar as duas parcelas vencidas depois do dia 10."></textarea>
                </div>
            </div>
            <div class="text-right mb-3"><button type="submit" class="btn btn-primary btn-sm"><i class="fas fa-plus mr-1"></i>Incluir promessa</button></div>
        </form>`
        : `<div class="text-right mb-3"><button type="button" class="btn btn-primary btn-sm" data-sem-permissao="${escapar(d.aviso_incluir)}"><i class="fas fa-plus mr-1"></i>Incluir promessa</button></div>`);

    const doCliente = (d) => d.data.map((p, i) => cartao(
        `<strong>${p.promessa ? dataBr(p.promessa) : "Sem data"}</strong>${i === 0 && d.data.length > 1 ? '<span class="badge badge-light border align-self-start">Em vigor</span>' : ""}${selo(p)}
        <span class="grid-subtitulo">${escapar(p.usuario)}${p.data ? ` · incluída em ${dataBr(p.data)}` : ""}</span>
        <button type="button" class="btn btn-sm btn-link text-danger p-0 ml-auto" ${d.pode_excluir ? `data-excluir-promessa="${p.id}"` : `data-sem-permissao="${escapar(d.aviso_excluir)}"`} title="Excluir esta promessa" aria-label="Excluir a promessa de ${p.promessa ? dataBr(p.promessa) : "sem data"}"><i class="fas fa-trash-alt"></i></button>`,
        `<div style="white-space:pre-line;overflow-wrap:anywhere">${escapar(p.descricao)}</div>`,
    )).join("") || '<p class="text-muted">Nenhuma promessa do cliente registrada.</p>';

    const dosTitulos = (t) => (t.bloqueado
        ? `<button type="button" class="btn btn-sm btn-light border" data-sem-permissao="${escapar(t.mensagem)}"><i class="fas fa-lock mr-1"></i>Ver as promessas dos títulos</button>`
        : t.data.map((p) => cartao(
            `<strong>${dataBr(p.promessa)}</strong>${p.em_aberto ? selo(p) : '<span class="badge badge-success align-self-start">Recebido</span>'}
            <span class="grid-subtitulo mr-auto"><a href="${base()}/financial/receipts/view/${encodeURIComponent(p.codigo)}" target="_blank" rel="noopener">Título ${escapar(p.codigo)}${p.documento ? ` · doc. ${escapar(p.documento)}` : ""}</a> · ${escapar(p.usuario)}${p.data ? ` · ${dataBr(p.data)}` : ""}</span>`,
            `<div style="white-space:pre-line;overflow-wrap:anywhere">${escapar(p.historico)}</div>`,
        )).join("") || '<p class="text-muted mb-0">Nenhuma promessa nos históricos de cobrança dos títulos.</p>');

    async function carregar() {
        let d;
        try { d = await consultar(url); } catch (r) { return falhou($m, r); }
        $m.find(".modal-body").html(`${formulario(d)}
            <h6 class="font-weight-bold">Promessas do cliente</h6>${doCliente(d)}
            <h6 class="font-weight-bold mt-4">Promessas dos títulos</h6>
            <p class="ajuda mt-0">Anotadas no histórico de cobrança de cada título. Aqui só para consulta.</p>${dosTitulos(d.titulos)}`);
    }

    $m.on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("submit", "#pc_form", async (e) => {
        e.preventDefault();
        const corpo = { promessa: String($m.find("#pc_data").val() || ""), descricao: String($m.find("#pc_descricao").val() || "").trim() };
        const pendentes = [];
        if (!corpo.promessa) pendentes.push(["#pc_data", "a data prometida"]);
        else if (corpo.promessa < hoje()) pendentes.push(["#pc_data", "uma data prometida de hoje em diante"]);
        if (!corpo.descricao) pendentes.push(["#pc_descricao", "a descrição"]);
        if (pendentes.length) {
            pendentes.forEach(([campo]) => $m.find(campo).addClass("is-invalid"));
            toastr["warning"](`Informe ${pendentes.map(([, nome]) => nome).join(" e ")}.`);
            return $m.find(pendentes[0][0]).trigger("focus");
        }
        const $botao = $m.find("#pc_form [type=submit]").prop("disabled", true);
        const r = await api_requisicao("POST", url, corpo);
        $botao.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir a promessa");
        toastr["success"]("Promessa incluída.");
        await carregar();
        aoAlterar(cliente.codigo);
    });
    $m.on("click", "[data-excluir-promessa]", async function () {
        const id = $(this).data("excluir-promessa");
        const c = await Swal.fire({ icon: "warning", title: "Excluir esta promessa?", text: "A exclusão fica no histórico do cliente.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `${url}/${encodeURIComponent(id)}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a promessa");
        toastr["success"]("Promessa excluída.");
        await carregar();
        aoAlterar(cliente.codigo);
    });
    carregar();
}
