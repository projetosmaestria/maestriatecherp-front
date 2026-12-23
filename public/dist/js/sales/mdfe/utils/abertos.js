import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { base, dataBr, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Aviso de MDF-e em aberto (autorizado e não encerrado) no cadastro e na janela de transmissão, com o motivo pelo qual a
 * SEFAZ pode recusar o novo (GET /mdfe/abertos ou `abertos` da prévia da emissão). Só avisa: o MDF-e pode ter sido encerrado
 * fora do Maestria ERP, e quem decide é a SEFAZ. "Encerrar" abre a mesma janela da lista (eventos.js).
 */

const VISIVEIS = 3;
const ESPERA = 500;

/** Há quantos dias o MDF-e foi emitido, por extenso. */
export const haDias = (dias) => (dias === null || dias === undefined || dias === "" ? "" : Number(dias) <= 0 ? "hoje" : `há ${Number(dias)} dia${Number(dias) === 1 ? "" : "s"}`);

function itemHtml(m) {
    const percurso = [m.uf_carregamento, m.uf_descarregamento].filter(Boolean).join(" › ");
    const detalhes = [
        m.data_emissao ? `Emitido em ${dataBr(m.data_emissao)}${haDias(m.dias) ? ` (${haDias(m.dias)})` : ""}` : "",
        m.placa ? `placa ${m.placa}` : "", percurso, m.empresa,
    ].filter(Boolean).join(" · ");
    return `<li class="d-flex flex-wrap align-items-center justify-content-between border-top py-2" style="gap:.5rem">
        <div style="flex:1 1 15rem;min-width:0">
            <div><a class="font-weight-bold text-dark" href="${base()}/sales/mdfe/view/${encodeURIComponent(m.id)}" target="_blank" rel="noopener">${m.serie ? `Série ${escapar(m.serie)} ` : ""}nº ${escapar(m.numero)}</a></div>
            <div class="small">${escapar(detalhes)}</div>
            ${m.motivo ? `<div class="small">${m.rejeicao ? `<b>Rejeição ${escapar(m.rejeicao)}:</b> ` : ""}${escapar(m.motivo)}</div>` : ""}
        </div>
        ${m.pode_encerrar ? `<button type="button" class="btn btn-sm btn-outline-primary ab-encerrar" data-codigo="${escapar(m.id)}" aria-label="Encerrar o MDF-e nº ${escapar(m.numero)}"><i class="fas fa-flag-checkered mr-1"></i>Encerrar</button>` : ""}
    </li>`;
}

/** HTML do aviso; vazio quando não há nada em aberto. `null` (a API não conseguiu conferir) vira um aviso discreto. */
export function abertosHtml(d) {
    if (d === undefined) return "";
    if (d === null) return '<p class="small text-muted mb-3">Não foi possível conferir agora se há outro MDF-e em aberto para este veículo.</p>';
    const mdfes = Array.isArray(d.mdfes) ? d.mdfes : [];
    const outras = Number(d.outras_empresas) || 0;
    if (!mdfes.length && !outras) return "";
    const recusa = mdfes.some((m) => m.rejeicao);
    const faltam = Math.max((Number(d.total) || 0) - mdfes.length, 0);
    const lista = (itens) => `<ul class="list-unstyled mb-0 mt-2">${itens.map(itemHtml).join("")}</ul>`;
    const resto = mdfes.slice(VISIVEIS);
    return `<div class="alert ${recusa ? "alert-warning" : "alert-light border"} mb-3" role="status">
        <div class="font-weight-bold"><i class="fas ${recusa ? "fa-exclamation-triangle" : "fa-info-circle"} mr-1"></i>${recusa ? "A SEFAZ pode recusar este MDF-e: há outro em aberto" : "Há outro MDF-e em aberto"}</div>
        <div class="small">Se a viagem já terminou, encerre-o antes de transmitir. Se ele foi encerrado fora do Maestria ERP, use "Consultar na SEFAZ" na tela dele.</div>
        ${mdfes.length ? lista(mdfes.slice(0, VISIVEIS)) : ""}
        ${resto.length ? `<details><summary class="small">Ver mais ${resto.length}</summary>${lista(resto)}</details>` : ""}
        ${faltam ? `<div class="small mt-1">E mais ${faltam} em aberto: veja na consulta de MDF-e.</div>` : ""}
        ${outras ? `<div class="small mt-1">${outras === 1 ? "Há 1 MDF-e em aberto" : `Há ${outras} MDF-e em aberto`} em empresa que você não acessa. Avise um supervisor.</div>` : ""}
    </div>`;
}

/**
 * Aviso que acompanha o cadastro. `parametros()` devolve os da consulta ou null quando ainda falta a empresa ou a placa.
 * conferir() espera o usuário parar de digitar e só consulta quando algo mudou; conferir(true) consulta de novo.
 */
export function acompanharAbertos({ $alvo, parametros, encerrar }) {
    let temporizador = null;
    let atual = "";
    let pedido = 0;

    async function consultar(forcar) {
        const p = parametros();
        const chave = p ? new URLSearchParams(p).toString() : "";
        if (!forcar && chave === atual) return;
        // Outra placa ou empresa: o aviso da anterior sai na hora
        if (chave !== atual) $alvo.empty();
        atual = chave;
        const vez = ++pedido;
        if (!chave) return;
        const r = await api_requisicao("GET", `/mdfe/abertos?${chave}`, null, { silencioso: true });
        if (vez !== pedido) return;
        $alvo.html(abertosHtml(r.ok ? r.dados : null));
    }

    $alvo.on("click", ".ab-encerrar", function () { encerrar($(this).attr("data-codigo")); });
    return {
        conferir(forcar = false) {
            clearTimeout(temporizador);
            temporizador = setTimeout(() => consultar(forcar), forcar ? 0 : ESPERA);
        },
    };
}
