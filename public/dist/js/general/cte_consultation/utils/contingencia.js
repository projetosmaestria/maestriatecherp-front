import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Transmitir o CT-e em contingência (033.20): quando a SEFAZ do estado está parada, o CT-e vai para a SEFAZ virtual que
 * atende a UF (SVC-RS ou SVC-SP, escolhida pelo SysNF). A API informa a situação das duas SEFAZ antes; sem a contingência
 * ativa não há o que transmitir. A justificativa é a mesma regra para um CT-e e para o lote (utils/lote.js).
 */

export const LIMITES_JUSTIFICATIVA = { min: 15, max: 250 };
const limpa = (v) => String(v || "").replace(/\s+/g, " ").trim();
/** Texto do problema da justificativa, ou undefined quando está certa. */
export const erroJustificativa = (v, { min } = LIMITES_JUSTIFICATIVA) => (limpa(v).length < min ? `Escreva a justificativa com pelo menos ${min} caracteres.` : undefined);

const situacaoSefaz = (nome, s, parada) => `<div class="d-flex justify-content-between align-items-start border-bottom py-2">
    <div class="text-left pr-2">${escapar(nome)}${!s.em_operacao && s.mensagem ? `<div class="small text-muted">${escapar(s.mensagem)}</div>` : ""}</div>
    <span class="badge badge-${s.em_operacao ? "success" : "danger"} mt-1">${s.em_operacao ? "Em operação" : parada}</span></div>`;

export function criarContingencia({ avisar, atualizar, autorizado, pendencias }) {
    async function transmitir(id, numero) {
        const negado = avisoPermissao("transmitir");
        if (negado) { Swal.fire({ icon: "error", title: "Acesso Negado", html: negado }); return; }
        Swal.fire({ title: "Consultando a SEFAZ…", html: "Com a SEFAZ parada, a resposta pode demorar alguns segundos.", allowOutsideClick: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
        const p = await api_requisicao("GET", `/consulta_cte/${id}/contingencia`);
        Swal.close();
        if (!p.ok) { avisar(p, "Transmitir em contingência"); return; }
        const d = p.dados;
        if (!d.pronto) { pendencias(numero, d.pendencias); return; }

        const { normal, contingencia, uf } = d.sefaz;
        const quadro = `${situacaoSefaz(`SEFAZ do estado (${uf})`, normal, "Parada")}${situacaoSefaz(`Contingência ${contingencia.autorizador}`, contingencia, "Não ativa")}`;
        if (!d.liberada) {
            Swal.fire({
                icon: "warning", title: "Contingência não está ativa",
                html: `${quadro}<p class="mt-3 mb-0">${normal.em_operacao ? 'A SEFAZ do estado está respondendo: use "Transmitir".' : "A contingência só funciona depois que a SEFAZ do estado a ativa. Aguarde alguns minutos e tente de novo."}</p>`,
            });
            return;
        }
        const ambiente = d.ambiente === "producao" ? "produção" : "homologação (sem valor fiscal)";
        const { min, max } = d.limites;
        const r = await Swal.fire({
            title: "Transmitir em contingência",
            html: `<p class="mb-2">CT-e <b>${escapar(d.serie ? `${d.serie}-` : "")}${escapar(d.numero)}</b>, em <b>${ambiente}</b>.</p>${quadro}
                ${normal.em_operacao ? '<p class="small alert alert-warning py-2 mt-2 mb-0">A SEFAZ do estado está respondendo. Prefira "Transmitir"; use a contingência só se o envio normal estiver falhando.</p>' : ""}`,
            input: "textarea", inputLabel: "Justificativa", inputPlaceholder: `Motivo da contingência (${min} a ${max} caracteres)`,
            inputAttributes: { maxlength: String(max), "aria-label": "Justificativa da contingência" }, inputValidator: (v) => erroJustificativa(v, d.limites),
            showCancelButton: true, confirmButtonText: "Transmitir em contingência", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
        const envio = await api_requisicao("POST", `/consulta_cte/${id}/transmitir`, { contingencia: { justificativa: limpa(r.value) } });
        atualizar(id);
        if (!envio.ok) { avisar(envio, "CT-e não autorizado"); return; }
        autorizado(envio.dados, id);
    }

    return { transmitir };
}
