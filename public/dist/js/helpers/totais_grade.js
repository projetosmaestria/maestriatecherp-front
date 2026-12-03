/*
 * Barra de totais das listagens financeiras (Pagamentos e Recebimentos), como a barra de status das consultas do desktop:
 * total de registros e soma dos filtrados (todas as páginas) + quantidade, total e total com acréscimos (juros + multa
 * até hoje, calculados pela API) dos selecionados. Os selecionados podem estar em várias páginas: os valores de cada
 * título ficam guardados quando a página é carregada (lembrar) e a soma usa os códigos marcados na grade.
 *
 * Uso:
 *   const totais = criarTotaisGrade("#totais_grade");
 *   totais.lembrar(resposta);                      // a cada resposta da listagem (data[].valor, data[].acrescimos, soma_valor, total)
 *   totais.desenhar(idsSelecionados, { selecao })  // selecao = false na visão em cards (só os totais dos filtrados)
 */

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

function bloco(rotulo, valor, { destaque = false, titulo = "" } = {}) {
    return `<div class="bt-item${destaque ? " bt-destaque" : ""}"${titulo ? ` title="${titulo}"` : ""}><span class="bt-rotulo">${rotulo}</span><span class="bt-valor">${valor}</span></div>`;
}

function criarTotaisGrade(seletor) {
    const valores = new Map();
    let registros = 0;
    let soma = 0;

    function lembrar(resposta) {
        const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
        lista.forEach((t) => valores.set(String(t.codigo), { valor: Number(t.valor) || 0, acrescimos: Number(t.acrescimos) || 0 }));
        registros = resposta ? parseInt(resposta.total, 10) || 0 : 0;
        soma = resposta ? Number(resposta.soma_valor) || 0 : 0;
    }

    function desenhar(ids = [], { selecao = true } = {}) {
        let total = 0;
        let comAcrescimos = 0;
        ids.map(String).forEach((c) => {
            const v = valores.get(c);
            if (!v) return;
            total += v.valor;
            comAcrescimos += v.valor + v.acrescimos;
        });
        const html = [
            bloco("Total de registros", numero(registros)),
            bloco("Total filtrado", moeda(soma), { titulo: "Soma dos valores de todos os títulos dos filtros, em todas as páginas" }),
        ];
        if (selecao) {
            html.push(
                bloco("Qtde selecionada", numero(ids.length)),
                bloco("Total selecionado", moeda(total), { destaque: ids.length > 0 }),
                bloco("Total selec. com acréscimos", moeda(comAcrescimos), {
                    destaque: ids.length > 0,
                    titulo: "Valor dos selecionados mais juros e multa até hoje, pelas regras do tipo de pagamento/recebimento de cada título",
                }),
            );
        }
        $(seletor).html(html.join(""));
    }

    return { lembrar, desenhar, valores };
}

export { criarTotaisGrade };
