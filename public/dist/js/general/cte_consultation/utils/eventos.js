import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, janela } from "../../../helpers/acoes_registro.js";

/*
 * Cancelamento e carta de correção do CT-e (API /consulta_cte/:id/cancelamento, /cancelar e /carta_correcao), como o
 * "Cancelar" e o "Enviar carta de correção" do desktop, e os títulos em aberto do CT-e substituído. As regras e os
 * impedimentos vêm da API.
 */

const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;
const ambienteTexto = (a) => (a === "producao" ? "produção" : "homologação (sem valor fiscal)");
const numeroCte = (d) => escapar(`${d.serie ? `${d.serie}-` : ""}${d.numero}`);

/** Mostra o aviso de permissão; devolve true quando o usuário não pode. */
function semPermissao(chave) {
    const aviso = avisoPermissao(chave);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return Boolean(aviso);
}
const impedido = (titulo, d) => Swal.fire({ icon: "warning", title: titulo, html: `Não é possível agora:${lista(d.impedimentos)}` });

/** `avisar(resposta, titulo)` mostra o erro da API; `atualizar(id)` recarrega a lista e a prévia. */
export function criarEventos({ avisar, atualizar }) {
    async function cancelar(id) {
        if (semPermissao("cancelar")) return;
        const p = await api_requisicao("GET", `/consulta_cte/${id}/cancelamento`);
        if (!p.ok) { avisar(p, "Cancelar CT-e"); return; }
        const d = p.dados;
        if (!d.pode) { impedido("Cancelar CT-e", d); return; }
        const { minimo, maximo } = d.limites;
        const titulos = d.titulos.length
            ? `<p class="small mb-1">Títulos a receber em aberto que serão excluídos:</p>${lista(d.titulos.map((t) => `${t.codigo}: parcela ${t.parcela}, ${moeda(t.valor)}, vence em ${dataBr(t.vencimento)}`))}` : "";
        const carta = d.tem_carta ? '<p class="small mb-2">Este CT-e tem carta de correção: a SEFAZ pode recusar o cancelamento.</p>' : "";
        const r = await Swal.fire({
            icon: "warning", title: `Cancelar CT-e ${numeroCte(d)}`,
            html: `<p class="mb-2">O cancelamento vai para a SEFAZ em <b>${ambienteTexto(d.ambiente)}</b> e não pode ser desfeito.</p>${titulos}${carta}`,
            input: "textarea", inputLabel: "Justificativa", inputPlaceholder: `Justificativa (${minimo} a ${maximo} caracteres)`,
            inputAttributes: { maxlength: String(maximo), "aria-label": "Justificativa do cancelamento" },
            inputValidator: (v) => (v.replace(/\s+/g, " ").trim().length < minimo ? `Escreva a justificativa com pelo menos ${minimo} caracteres.` : undefined),
            showCancelButton: true, confirmButtonText: "Cancelar CT-e", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!r.isConfirmed) return;
        const envio = await api_requisicao("POST", `/consulta_cte/${id}/cancelar`, { justificativa: r.value });
        atualizar(id);
        if (!envio.ok) { avisar(envio, "CT-e não cancelado"); return; }
        const c = envio.dados;
        Swal.fire({
            icon: c.titulos_mantidos.length ? "warning" : "success", title: "CT-e cancelado",
            html: [
                c.protocolo ? `Protocolo ${escapar(c.protocolo)}` : "",
                c.fora_do_prazo ? "<br>A SEFAZ registrou o cancelamento como fora do prazo." : "",
                c.titulos_excluidos.length ? `<p class="small mt-2 mb-0">Títulos excluídos: ${c.titulos_excluidos.join(", ")}.</p>` : "",
                c.titulos_mantidos.length ? `<p class="small mt-2 mb-1">Resolva no financeiro os títulos que não puderam ser excluídos:</p>${lista(c.titulos_mantidos.map((t) => `${t.codigo}: ${t.motivo}`))}` : "",
            ].join(""),
        });
    }

    /**
     * Títulos em aberto do CT-e que este substituiu. Depois de autorizar (`aposAutorizar`), só aparece se houver o que cancelar
     * ou resolver; pelo botão da prévia, sempre responde.
     */
    async function titulosSubstituido(id, { aposAutorizar = false } = {}) {
        const titulo = "Títulos do CT-e substituído";
        if (aposAutorizar ? avisoPermissao("cancelar") : semPermissao("cancelar")) return;
        const p = await api_requisicao("GET", `/consulta_cte/${id}/titulos_substituido`);
        if (!p.ok) { avisar(p, titulo); return; }
        const d = p.dados;
        const ficam = d.titulos_mantidos.length
            ? `<p class="small mb-1">Resolva no financeiro os que não podem ser cancelados aqui:</p>${lista(d.titulos_mantidos.map((t) => `${t.codigo}: ${t.motivo}`))}` : "";
        if (!d.pode) {
            if (aposAutorizar && !ficam) return;
            if (d.impedimentos.length) { impedido(titulo, d); return; }
            await Swal.fire({ icon: "info", title: titulo, html: ficam || `O CT-e ${numeroCte(d.original)} não tem recebimento em aberto.` });
            return;
        }
        const r = await Swal.fire({
            icon: "warning", title: titulo,
            html: `<p class="mb-2">O CT-e <b>${numeroCte(d.original)}</b> foi substituído pelo <b>${numeroCte(d)}</b> e ainda tem recebimento em aberto. Sem cancelar, o frete é cobrado duas vezes.</p>
                <p class="small mb-1">Títulos que serão excluídos:</p>${lista(d.titulos.map((t) => `${t.codigo}: parcela ${t.parcela}, ${moeda(t.valor)}, vence em ${dataBr(t.vencimento)}`))}${ficam}`,
            showCancelButton: true, confirmButtonText: "Cancelar os títulos", cancelButtonText: aposAutorizar ? "Agora não" : "Voltar", confirmButtonColor: "#d33",
        });
        if (!r.isConfirmed) return;
        const envio = await api_requisicao("POST", `/consulta_cte/${id}/titulos_substituido`, { titulos: d.titulos.map((t) => t.codigo) });
        atualizar(id);
        if (!envio.ok) { avisar(envio, "Títulos não cancelados"); return; }
        const c = envio.dados;
        Swal.fire({
            icon: c.titulos_mantidos.length ? "warning" : "success", title: c.titulos_excluidos.length ? "Títulos cancelados" : "Nenhum título cancelado",
            html: [
                c.titulos_excluidos.length ? `<p class="small mb-1">Excluídos: ${c.titulos_excluidos.join(", ")}.</p>` : "",
                c.titulos_mantidos.length ? `<p class="small mb-1">Resolva no financeiro os que ficaram:</p>${lista(c.titulos_mantidos.map((t) => `${t.codigo}: ${t.motivo}`))}` : "",
            ].join(""),
        });
    }

    async function carta(id) {
        if (semPermissao("transmitir")) return;
        const p = await api_requisicao("GET", `/consulta_cte/${id}/carta_correcao`);
        if (!p.ok) { avisar(p, "Carta de correção"); return; }
        if (!p.dados.pode) { impedido("Carta de correção", p.dados); return; }
        abrirCarta(id, p.dados);
    }

    function abrirCarta(id, d) {
        const campos = new Map(d.grupos.flatMap((g) => g.campos.map((c) => [`${g.grupo}.${c.campo}`, c])));
        const opcoes = d.grupos.map((g) => `<optgroup label="${escapar(g.nome)}">${g.campos.map((c) => `<option value="${g.grupo}.${c.campo}">${escapar(g.nome)}: ${escapar(c.nome)}</option>`).join("")}</optgroup>`).join("");
        const $m = janela(`Carta de correção ${d.sequencia}`, `CT-e ${numeroCte(d)} · ${ambienteTexto(d.ambiente)}`, "modal-lg");
        const anterior = d.ultima
            ? `<div class="alert alert-info small">A carta ${d.ultima.sequencia}${d.ultima.data ? `, de ${escapar(dataBr(d.ultima.data))} ${escapar(d.ultima.hora)}` : ""}, deixa de valer quando esta for registrada.
                ${d.correcoes.length ? "As correções dela já estão abaixo: mantenha as que continuam valendo." : ""}</div>` : "";
        $m.find(".modal-body").html(`${anterior}
            <div class="carta-correcoes"></div>
            <button type="button" class="btn btn-light border btn-sm carta-incluir"><i class="fas fa-plus mr-1"></i>Incluir correção</button>
            <p class="small text-muted mt-3 mb-0">A carta não pode corrigir valores do imposto (base, alíquota, quantidade, valor da prestação), trocar o emitente, o tomador, o remetente ou o destinatário,
                nem mudar a data de emissão ou de saída.</p>`);
        $m.find(".modal-footer").append('<button type="button" class="btn btn-primary carta-enviar"><i class="fas fa-paper-plane mr-1"></i>Enviar carta</button>');
        const $lista = $m.find(".carta-correcoes");
        let ordem = 0;

        const incluir = (c = null) => {
            const n = ++ordem;
            const $l = $(`<div class="border rounded p-2 mb-2 carta-linha">
                <div class="form-row">
                    <div class="form-group col-md-6 mb-2"><label class="obrigatorio" for="carta_campo_${n}">Campo</label><select id="carta_campo_${n}" class="custom-select carta-campo"><option value="">Escolha…</option>${opcoes}</select></div>
                    <div class="form-group col-md-6 mb-2"><label class="obrigatorio" for="carta_valor_${n}">Valor correto</label><input type="text" id="carta_valor_${n}" class="form-control carta-valor" maxlength="${d.limites.valor}" autocomplete="off"></div>
                </div>
                <div class="d-flex justify-content-between align-items-center"><span class="small text-muted carta-atual"></span>
                    <button type="button" class="btn btn-sm btn-light border carta-remover" aria-label="Remover correção"><i class="fas fa-trash-alt"></i></button></div>
            </div>`);
            $lista.append($l);
            if (c) { $l.find(".carta-campo").val(`${c.grupo}.${c.campo}`); $l.find(".carta-valor").val(c.valor); }
            mostrarAtual($l);
            return $l;
        };
        const mostrarAtual = ($l) => {
            const c = campos.get($l.find(".carta-campo").val());
            $l.find(".carta-atual").text(c ? `No CT-e: ${c.atual || "não informado"}` : "");
        };

        (d.correcoes.length ? d.correcoes : [null]).forEach(incluir);
        $m.on("click", ".carta-incluir", () => incluir().find(".carta-campo").trigger("focus"));
        $m.on("click", ".carta-remover", function () { $(this).closest(".carta-linha").remove(); if (!$lista.children().length) incluir(); });
        $m.on("change", ".carta-campo", function () { mostrarAtual($(this).closest(".carta-linha")); });
        $m.on("click", ".carta-enviar", async function () {
            const linhas = $lista.children().toArray().map((el) => ({ $l: $(el), chave: $(el).find(".carta-campo").val(), valor: $(el).find(".carta-valor").val().trim() }));
            const incompleta = linhas.find((l) => !l.chave || !l.valor);
            if (incompleta) {
                toastr["warning"]("Escolha o campo e informe o valor correto em todas as correções.");
                incompleta.$l.find(incompleta.chave ? ".carta-valor" : ".carta-campo").trigger("focus");
                return;
            }
            const ok = await Swal.fire({
                icon: "question", title: "Enviar carta de correção", html: `Registrar na SEFAZ, em <b>${ambienteTexto(d.ambiente)}</b>, a carta ${d.sequencia} do CT-e <b>${numeroCte(d)}</b>? Ela não pode ser desfeita, só substituída por outra.`,
                showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
            });
            if (!ok.isConfirmed) return;
            const $b = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", `/consulta_cte/${id}/carta_correcao`, {
                correcoes: linhas.map(({ chave, valor }) => { const [grupo, campo] = chave.split("."); return { grupo, campo, valor }; }),
            });
            $b.prop("disabled", false);
            if (!r.ok) { avisar(r, "Carta de correção não registrada"); return; } // os dados continuam na janela
            $m.modal("hide");
            atualizar(id);
            const recuperada = r.dados.recuperado
                ? `<p class="small mt-2 mb-1">Esta carta já tinha sido registrada num envio anterior, com as correções abaixo. Se faltar alguma, envie outra carta.</p>${lista(r.dados.correcoes.map((c) => `${c.nome}: ${c.valor}`))}` : "";
            Swal.fire({ icon: recuperada ? "info" : "success", title: `Carta de correção ${r.dados.sequencia} registrada`, html: `${r.dados.protocolo ? `Protocolo ${escapar(r.dados.protocolo)}` : ""}${recuperada}` });
        });
    }

    return { cancelar, carta, titulosSubstituido };
}
