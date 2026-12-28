import { criarFiltroAvancado } from "./filtro_avancado.js";
import { consultarApi } from "./api/consulta.js";

/*
 * Liga o filtro avançado a uma listagem com a marcação padrão (#btnFiltroAvancado, #menu_filtros_salvos,
 * #painel_filtro_avancado e #etiquetas_filtro_avancado): contagem, filtro guardado na aba e parâmetros da grid e da
 * exportação. A API da tela precisa de GET <recurso>/filtros e de aceitar `avancado` e `somente_total=1` na lista.
 *
 *   const avancado = await ligarFiltroAvancado({ tela, recurso, singular, plural, filtros: lerFiltros, aoAplicar: recarregar });
 *   grid:     { ...lerFiltros(), ...avancado.parametros() }
 *   exportar: { ...lerFiltros(), ...avancado.parametros({ comTexto: true }) }
 *   recarregar(): avancado.guardar();  "Limpar": avancado.limpar()
 */
export async function ligarFiltroAvancado({ tela, recurso, singular, plural, filtros, aoAplicar }) {
    const chave = `${tela}_filtro_avancado`;
    const filtro = criarFiltroAvancado({
        tela, catalogo: `${recurso}/filtros`, nomeSingular: singular, nomePlural: plural,
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultarApi(recurso, { ...filtros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r.ok && r.dados && r.dados.total !== undefined ? Number(r.dados.total) : null)),
        aoAplicar,
    });
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { /* armazenamento indisponível */ }
    await filtro.restaurar(salvo || {});
    return {
        parametros({ comTexto = false } = {}) {
            const definicao = filtro.definicao();
            if (!definicao) return {};
            return { avancado: JSON.stringify(definicao), ...(comTexto ? { avancado_texto: filtro.descricao() } : {}) };
        },
        guardar() { try { sessionStorage.setItem(chave, JSON.stringify(filtro.estado())); } catch (e) { /* armazenamento indisponível */ } },
        limpar: () => filtro.limpar(),
    };
}
