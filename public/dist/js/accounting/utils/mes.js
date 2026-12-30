import { base, escapar, iso } from "../../helpers/tela_inicial.js";

/*
 * Peças comuns da tela inicial do Contábil e da Conferência do mês: selo da situação e links para as telas de origem. O link
 * grava no sessionStorage o filtro da tela de destino (mesma chave e formato que ela usa) e a abre já no mês e na empresa.
 */

export const SELOS = {
    OK: ["ti-selo-ok", "fa-check"], PENDENTE: ["ti-selo-aviso", "fa-clock"], ATENCAO: ["ti-selo-alerta", "fa-exclamation-triangle"],
    ANDAMENTO: ["ti-selo-neutro", "fa-spinner"], NEUTRO: ["ti-selo-neutro", "fa-minus"], BLOQUEADO: ["ti-selo-neutro", "fa-lock"],
};
export const mesBr = (m) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;
export const selo = (situacao, nome) => {
    const [classe, icone] = SELOS[situacao] || SELOS.NEUTRO;
    return `<span class="ti-selo ${classe}"><i class="fas ${icone}" aria-hidden="true"></i>${escapar(nome)}</span>`;
};

/** mes() e filial() devolvem o que está escolhido na tela; o aviso de permissão vem de data-aviso-<aviso> da .tela-inicial. */
export function criarLinks({ mes, filial }) {
    const periodo = () => {
        const [ano, m] = mes().split("-").map(Number);
        return [`${mes()}-01`, iso(new Date(ano, m, 0))];
    };
    const sped = () => ({ texto: "", filial: filial(), periodo_inicio: mes(), periodo_fim: mes() });
    /** Destino: rota, aviso de permissão, chave do filtro (e do avançado, limpo ao abrir) e o filtro do mês. */
    const DESTINOS = {
        conferencia: { rota: "accounting/month_check", chave: "contabil_conferencia_mes_filtros", filtro: () => ({ mes: mes(), filial: filial() }) },
        xml: {
            rota: "general/batch_export", aviso: "xml", chave: "exportacao_lote_filtros",
            filtro: () => ({ documento: "notas", empresa: filial(), movimento: "todos", origem: "propria", emissao_de: periodo()[0], emissao_ate: periodo()[1], autorizadas: "S", canceladas: "S", nao_exportadas: "N" }),
        },
        sped_fiscal: { rota: "accounting/sped_fiscal", aviso: "sped", chave: "contabil_sped_fiscal_filtros", avancado: "contabil_sped_fiscal_filtro_avancado", filtro: sped },
        sped_contribuicoes: { rota: "accounting/sped_contributions", aviso: "sped", chave: "contabil_sped_contribuicoes_filtros", avancado: "contabil_sped_contribuicoes_filtro_avancado", filtro: sped },
        competencia: { rota: "accounting/competences", aviso: "competencia", chave: "competencias_contabeis_filtros", avancado: "competencias_contabeis_filtro_avancado", filtro: () => ({ texto: mesBr(mes()), filial: filial() }) },
        guias: { rota: "accounting/tax_guides", aviso: "guias", chave: "contador_guia_filtros", avancado: "contador_guia_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), mes_inicial: mes(), mes_final: mes() }) },
        // situacao: a do item clicado no Painel do escritório
        pendencias: { rota: "accounting/accountant_requests", chave: "contador_pendencia_filtros", avancado: "contador_pendencia_filtro_avancado", filtro: (situacao = "PENDENTES") => ({ texto: "", situacao, filial: filial() }) },
        documentos: { rota: "accounting/accountant_documents", chave: "contador_documento_filtros", avancado: "contador_documento_filtro_avancado", filtro: (situacao = "") => ({ texto: "", situacao, filial: filial() }) },
        inicio: { rota: "accounting/home", chave: "contabil_tela_inicial_filtros", filtro: () => ({ mes: mes(), filial: filial() }) },
        cbs: { rota: "accounting/cbs_panel", aviso: "cbs", chave: "painel_cbs_filtros", filtro: () => ({ empresa: filial(), semaforo: "" }) },
        faturamentos: { rota: "financial/billings", aviso: "faturamentos", chave: "faturamentos_filtros", avancado: "faturamentos_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), data_inicial: periodo()[0], data_final: periodo()[1] }) },
        series: { rota: "general/series", aviso: "series", chave: "series_filtros", avancado: "series_filtro_avancado", filtro: () => ({ texto: "", filial: filial() }) },
        espelho: { rota: "accounting/tax_mirror", aviso: "espelho", chave: "contabil_espelho_fiscal_filtros", avancado: "contabil_espelho_fiscal_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), mes: mes() }) },
        espelho_diferente: { rota: "accounting/tax_mirror", aviso: "espelho", chave: "contabil_espelho_fiscal_filtros", avancado: "contabil_espelho_fiscal_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), mes: mes(), faturamento: "DX" }) },
        ciap: { rota: "accounting/ciap", aviso: "ciap", chave: "contabil_ciap_filtros", avancado: "contabil_ciap_filtro_avancado", filtro: () => ({ texto: "", filial: filial() }) },
        bloco_k: { rota: "accounting/estoque_sped", aviso: "bloco-k", chave: "contabil_estoque_sped_filtros", avancado: "contabil_estoque_sped_filtro_avancado", filtro: () => ({ texto: "", filial: filial(), mes_inicial: mes(), mes_final: mes() }) },
    };

    function link(destino, texto, rotulo = "") {
        const d = DESTINOS[destino];
        const bloqueio = d.aviso ? $(".tela-inicial").attr(`data-aviso-${d.aviso}`) || "" : "";
        const attrs = bloqueio ? `href="#" data-sem-permissao="${escapar(bloqueio)}"` : `href="${base()}/${d.rota}" data-destino="${destino}"`;
        return `<a ${attrs} class="ti-link-acao"${rotulo ? ` aria-label="${escapar(rotulo)}"` : ""}>${bloqueio ? '<i class="fas fa-lock mr-1" aria-hidden="true"></i>' : ""}${escapar(texto)}</a>`;
    }

    /** Grava o filtro do destino antes de abrir (inclusive em outra aba). */
    function ligar() {
        $(document).on("click auxclick", "a[data-destino]", function () {
            const d = DESTINOS[$(this).data("destino")];
            try {
                sessionStorage.setItem(d.chave, JSON.stringify(d.filtro()));
                if (d.avancado) sessionStorage.removeItem(d.avancado);
            } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
        });
    }

    /** Rota e filtro ({ chave: valor }) de um destino, para abrir a tela por outro caminho (ex.: em outra empresa). */
    const abertura = (destino, situacao) => ({ rota: DESTINOS[destino].rota, filtros: { [DESTINOS[destino].chave]: DESTINOS[destino].filtro(situacao) }, limpar: DESTINOS[destino].avancado });
    return { link, ligar, abertura };
}
