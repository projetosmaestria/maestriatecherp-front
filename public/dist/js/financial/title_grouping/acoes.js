import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Ações de agrupamento/desmembramento no "Mais ações" das listagens de contas a receber (tipo R) e a pagar (tipo P):
 * abrir a tela Agrupar/desmembrar a partir do título e cancelar o agrupamento que gerou o título (como o desktop:
 * os títulos de origem voltam a ficar em aberto e os gerados são excluídos). A API confere permissão e regras.
 */

const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** Títulos de origem de um título gerado por agrupamento ("Origem" do desktop; permissão 102.07 / 115.06 conferida pela API). */
export async function verOrigem(tipo, codigo) {
    const r = await api_requisicao("GET", `/contas_${tipo === "R" ? "receber" : "pagar"}/${encodeURIComponent(codigo)}/agrupamento`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar a origem");
    const tela = tipo === "R" ? "receipts" : "payments";
    const linhas = (r.dados.origem || []).map((x) => `<tr><td><a href="${base()}/financial/${tela}/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">${escapar(x.codigo)}</a></td>
        <td>${escapar(x.documento || "")}</td><td>${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.valor)}</td></tr>`).join("");
    Swal.fire({
        title: `Origem do título ${escapar(codigo)}`, width: 640, confirmButtonColor: "#375265", confirmButtonText: "Fechar",
        html: linhas ? `<p class="small text-muted">Este título foi gerado ao agrupar ou desmembrar os títulos abaixo.</p><table class="table table-sm text-left mb-0"><thead><tr><th>Título</th><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>${linhas}</tbody></table>`
            : "Não foram encontrados os títulos de origem deste agrupamento.",
    });
}

/** Abre a tela de agrupamento com os filtros do título (cliente/fornecedor, tipo, plano e empresa) e ele marcado. */
export function abrirAgrupamento(tipo, t) {
    const tela = tipo === "R" ? "receipts" : "payments";
    location.href = `${base()}/financial/title_grouping/${tela}?titulo=${encodeURIComponent(t.codigo)}`;
}

/** Cancela o agrupamento/desmembramento que gerou o título. */
export async function cancelarAgrupamento(tipo, t, aoConcluir) {
    // Quando a linha da grid ou a prévia já trazem o grupo, avisa sem ir à API (senão a API responde 422)
    const conhecido = t.agrup_origem !== undefined || (t.agrupamento && typeof t.agrupamento === "object");
    const origem = t.agrupamento && typeof t.agrupamento === "object" ? Number(t.agrupamento.origem) || 0 : Number(t.agrup_origem) || 0;
    if (conhecido && !origem) return toastr["info"]("Este título não é resultado de um agrupamento/desmembramento.");
    const c = await Swal.fire({
        icon: "warning", title: "Cancelar agrupamento/desmembramento?",
        html: `<p class="mb-2">Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}</p>
            <p class="small text-muted mb-0">Todos os títulos gerados por este agrupamento serão <strong>excluídos</strong> e os títulos de origem voltam a ficar em aberto para ${tipo === "R" ? "receber" : "pagar"}.
            Só é possível enquanto nenhum título gerado foi baixado${tipo === "R" ? ", descontado" : ""}, agrupado de novo ou teve boleto emitido.</p>`,
        showCancelButton: true, confirmButtonText: "Cancelar o agrupamento", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/agrupamento_titulos/${tipo}/${encodeURIComponent(t.codigo)}/cancelar`, {});
    if (!r.ok) {
        const impedem = r.dados && Array.isArray(r.dados.impedem) ? r.dados.impedem : null;
        if (r.status === 409 && impedem) {
            return Swal.fire({
                icon: "warning", title: "Não foi possível cancelar", confirmButtonColor: "#375265",
                html: `<p>${escapar(r.mensagem)}</p><ul class="text-left mb-0">${impedem.map((x) => `<li>Título ${escapar(x.codigo)}${x.documento ? ` (doc. ${escapar(x.documento)})` : ""}: ${escapar(x.motivo)}</li>`).join("")}</ul>`,
            });
        }
        return avisarErroApi(r, "Não foi possível cancelar o agrupamento/desmembramento");
    }
    const d = r.dados;
    const tela = tipo === "R" ? "receipts" : "payments";
    await Swal.fire({
        icon: "success", title: "Agrupamento cancelado", confirmButtonColor: "#375265", width: 600,
        html: `<p>${escapar(d.message)}</p>${d.originais.length ? `<p class="mb-1 text-left"><strong>Títulos de origem liberados:</strong></p><ul class="text-left mb-0">${d.originais.map((o) => `<li><a href="${base()}/financial/${tela}/view/${encodeURIComponent(o.codigo)}" target="_blank" rel="noopener">Título ${escapar(o.codigo)}</a>${o.documento ? ` · doc. ${escapar(o.documento)}` : ""} · ${moeda(o.valor)} · vence ${dataBr(o.vencimento)}</li>`).join("")}</ul>` : ""}`,
    });
    if (aoConcluir) aoConcluir();
}
