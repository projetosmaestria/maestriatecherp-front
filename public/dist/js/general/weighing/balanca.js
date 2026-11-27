/*
 * Leitura da balança rodoviária pelo navegador, como a thread TPesagem do desktop: a cada segundo, GET em
 * http://IP:PORTA (parâmetros da empresa), que responde JSON com "net" (peso líquido em kg) e "is_stable".
 * A balança fica na rede da empresa, por isso quem lê é o navegador do operador (a API não alcança a balança).
 * Se o serviço da balança não responder (desligado, fora da rede ou sem liberar a leitura pelo navegador), a tela
 * mostra o aviso e a pesagem pode ser manual.
 *
 *   const leitor = criarLeitorBalanca({ ip, porta }, (leitura) => { ... });  // leitura: { peso, estavel } | { erro } | null
 *   leitor.iniciar(); leitor.parar(); leitor.leitura();
 */

const INTERVALO = 1000;
const TEMPO_LIMITE = 2500;

export function criarLeitorBalanca(balanca, aoLer) {
    let temporizador = null;
    let ativo = false;
    let ultima = null;

    async function ler() {
        if (!ativo) return;
        const controle = new AbortController();
        const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE);
        try {
            const r = await fetch(`http://${balanca.ip}:${balanca.porta}`, { signal: controle.signal, cache: "no-store" });
            const j = await r.json();
            const peso = Number(j.net);
            if (!Number.isFinite(peso)) throw new Error("resposta sem peso");
            ultima = { peso, estavel: j.is_stable === true || j.is_stable === "true" || j.is_stable === 1 };
        } catch (e) {
            ultima = { erro: `Sem comunicação com a balança (${balanca.ip}:${balanca.porta}).` };
        } finally {
            clearTimeout(limite);
        }
        if (!ativo) return;
        aoLer(ultima);
        temporizador = setTimeout(ler, INTERVALO);
    }

    return {
        iniciar() {
            if (!balanca || ativo) return;
            ativo = true;
            ultima = null;
            aoLer(null);
            ler();
        },
        parar() {
            ativo = false;
            clearTimeout(temporizador);
        },
        /** Última leitura válida ({ peso, estavel }) ou null. */
        leitura: () => (ultima && !ultima.erro ? ultima : null),
    };
}
