/*
 * Seleção dos lançamentos a conciliar, guardada entre as páginas e as mudanças de filtro (como as marcas da grid do
 * desktop). Guarda a linha da API de cada código para a janela de conciliação e os totais. Só entram lançamentos que
 * a API diz que podem ser conciliados (rec.acoes.conciliar.pode); o limite é o da API (opcoes.limites.itens).
 */

export const podeConciliar = (r) => !!(r && r.acoes && r.acoes.conciliar && r.acoes.conciliar.pode);

export function criarSelecao({ limite = 500, aoMudar = () => {} } = {}) {
    const itens = new Map();
    const avisarLimite = () => toastr["warning"](`Concilie no máximo ${limite} lançamentos por vez.`);

    const api = {
        marcado: (codigo) => itens.has(String(codigo)),
        podeMarcar: podeConciliar,
        tamanho: () => itens.size,
        /** Avisa a tela de novo (ex.: depois de desenhar outra página). */
        atualizar: () => aoMudar(),
        lista: () => [...itens.values()],
        codigos: () => [...itens.keys()],
        /** Marca (true) ou desmarca; devolve se ficou marcado. */
        definir(r, marcar) {
            const k = String(r.codigo);
            if (marcar && !itens.has(k)) {
                if (!podeConciliar(r)) return false;
                if (itens.size >= limite) { avisarLimite(); return false; }
                itens.set(k, r);
            } else if (!marcar) {
                itens.delete(k);
            }
            aoMudar();
            return itens.has(k);
        },
        /** Marca vários de uma vez (sem avisar a cada um); devolve quantos entraram. */
        adicionar(lista) {
            let novos = 0;
            for (const r of lista) {
                if (itens.size >= limite) { avisarLimite(); break; }
                if (podeConciliar(r) && !itens.has(String(r.codigo))) { itens.set(String(r.codigo), r); novos += 1; }
            }
            aoMudar();
            return novos;
        },
        remover(codigos) {
            codigos.forEach((c) => itens.delete(String(c)));
            aoMudar();
        },
        limpar() {
            itens.clear();
            aoMudar();
        },
        /** Soma dos selecionados: { quantidade, bruto, taxa, liquido }. */
        totais() {
            const t = { quantidade: itens.size, bruto: 0, taxa: 0, liquido: 0 };
            itens.forEach((r) => { t.bruto += r.bruto; t.taxa += r.valor_taxa; t.liquido += r.liquido; });
            ["bruto", "taxa", "liquido"].forEach((k) => { t[k] = Math.round(t[k] * 100) / 100; });
            return t;
        },
    };
    return api;
}
