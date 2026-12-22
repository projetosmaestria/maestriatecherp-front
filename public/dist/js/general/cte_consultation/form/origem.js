import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarCte } from "../../../helpers/buscas/cte.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * CT-e de origem: o complementado (tipo 1) ou o substituído (tipo 3). A busca mostra só os autorizados da empresa; a API
 * confere se ele serve e devolve os dados, que a tela copia em aoCopiar. No substituto, a SEFAZ exige as mesmas partes, UFs,
 * serviço e notas do original, por isso esses campos ficam travados.
 */
export const COMPLEMENTO = "1";
export const SUBSTITUICAO = "3";

export function criarOrigem({ tipo, empresa, cteAtual, aoCopiar, aoMudar }) {
    let atual = null;

    function mostrar(o) {
        atual = o;
        $("#referencia_texto").val(o ? `CT-e ${o.numero}${o.serie ? `/${o.serie}` : ""}${o.tomador_nome ? ` - ${o.tomador_nome}` : ""}` : "").removeClass("is-invalid");
        $("#ajuda_referencia").text(o ? [o.data_emissao ? `emitido em ${dataBr(o.data_emissao)}` : "", moeda(o.total), o.chave ? `chave ${o.chave}` : ""].filter(Boolean).join(" · ") : "Só os autorizados e não cancelados.");
    }
    const avisar = (avisos) => $("#avisos_referencia").html(avisos.map((a) => `<div class="alert alert-warning small py-2 mb-2">${escapar(a)}</div>`).join(""));

    /** Lê o CT-e na API e passa os dados à tela. Devolve false quando ele não serve. */
    async function escolher(codigo) {
        const r = await api_requisicao("GET", `/consulta_cte/cadastro/origem/${encodeURIComponent(codigo)}?${new URLSearchParams({ tipo: tipo(), cte: cteAtual() || "" })}`);
        if (!r.ok) {
            const erros = (r.dados && r.dados.erros) || [];
            if (r.status !== 422 || !erros.length) await avisarErroApi(r, "Não foi possível usar este CT-e");
            else await Swal.fire({ icon: "warning", title: "Este CT-e não pode ser usado", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
            return false;
        }
        const c = r.dados;
        mostrar({ codigo: c.codigo, numero: c.numero, serie: c.serie_numero, chave: c.chave, data_emissao: c.data_emissao, total: c.total, tomador_nome: c.tomador.nome });
        avisar(c.avisos);
        if (tipo() === SUBSTITUICAO) $("#observacao_substituicao").val(c.observacao_substituicao);
        await aoCopiar(c);
        aoMudar();
        return true;
    }

    function limpar() {
        mostrar(null);
        avisar([]);
        $("#observacao_substituicao").val("");
    }

    $("#btn_referencia").on("click", () => buscarCte({
        titulo: tipo() === COMPLEMENTO ? "CT-e a complementar" : "CT-e a substituir", params: { situacoes: "A", ...(empresa() ? { empresa: empresa() } : {}) },
        temValor: () => !!atual, aoLimpar: () => { limpar(); aoMudar(); },
        aoSelecionar: (c) => escolher(c.id),
    }));
    $("#btn_referencia_limpar").on("click", () => { limpar(); aoMudar(); });

    return { atual: () => atual, mostrar, escolher, limpar };
}
