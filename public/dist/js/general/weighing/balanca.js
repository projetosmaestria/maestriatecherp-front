/*
 * Leitura da balança rodoviária pelo navegador, como a thread TPesagem do desktop: a cada segundo, GET em
 * http://IP:PORTA (parâmetros da empresa), que responde JSON com "net" (peso líquido em kg) e "is_stable".
 * A balança fica na rede da empresa, por isso quem lê é o navegador do operador (a API não alcança a balança).
 * Quem responde é o Maestria ERP Balança (repositório sax-separacao, modo balança). Sem peso válido ele responde 503 com o motivo
 * em "status_msg" (balança desligada, peso negativo...), mostrado na tela. Se o programa não responder (fechado, fora da
 * rede ou, como o XKEYBalancaSRV do desktop, sem liberar a leitura pelo navegador), a tela mostra o aviso e a pesagem
 * pode ser manual.
 *
 *   const leitor = criarLeitorBalanca({ ip, porta }, (leitura) => { ... });  // leitura: { peso, estavel } | { erro } | null
 *   leitor.iniciar(); leitor.parar(); leitor.leitura();
 */

const INTERVALO = 1000;
const TEMPO_LIMITE = 2500;
const TEMPO_AUTORIZACAO = 60000;

/**
 * Autorização do navegador para acessar a rede local ("prompt", "denied", "granted" ou "" quando ele não tem essa
 * pergunta): o Chrome e o Edge pedem uma vez, com o Maestria ERP em https. As versões novas separam o próprio computador
 * ("loopback-network") da rede ("local-network"); as primeiras tinham um nome só.
 */
async function autorizacao(ip) {
    const nome = /^(localhost|127\.)/i.test(ip) ? "loopback-network" : "local-network";
    for (const name of [nome, "local-network-access"]) {
        try {
            return (await navigator.permissions.query({ name })).state;
        } catch (e) { /* nome que este navegador não conhece */ }
    }
    return "";
}

function semComunicacao({ ip, porta }, permissao) {
    if (permissao === "denied") return "O navegador está bloqueando a balança. Clique no ícone ao lado do endereço do site, permita o acesso à rede local e recarregue a página.";
    if (permissao === "prompt") return "Permita o acesso à rede local quando o navegador perguntar: é assim que a tela lê a balança.";
    return `Sem comunicação com a balança (${ip}:${porta}). Confira se o Maestria ERP Balança está aberto.`;
}

export function criarLeitorBalanca(balanca, aoLer) {
    let temporizador = null;
    let ativo = false;
    let ultima = null;

    async function ler() {
        if (!ativo) return;
        const controle = new AbortController();
        const permissao = window.isSecureContext ? await autorizacao(balanca.ip) : "";
        // Com a pergunta na tela, avisa e espera a resposta do usuário em vez de desistir do pedido
        const aviso = setTimeout(() => ativo && permissao === "prompt" && aoLer({ erro: semComunicacao(balanca, permissao) }), 700);
        const limite = setTimeout(() => controle.abort(), permissao === "prompt" ? TEMPO_AUTORIZACAO : TEMPO_LIMITE);
        try {
            const r = await fetch(`http://${balanca.ip}:${balanca.porta}`, { signal: controle.signal, cache: "no-store" });
            const j = await r.json();
            if (!r.ok) {
                ultima = { erro: String(j.status_msg || "A balança não está mandando o peso.") };
                return;
            }
            const peso = Number(j.net);
            if (!Number.isFinite(peso)) throw new Error("resposta sem peso");
            ultima = { peso, estavel: j.is_stable === true || j.is_stable === "true" || j.is_stable === 1 };
        } catch (e) {
            ultima = { erro: semComunicacao(balanca, permissao) };
        } finally {
            clearTimeout(limite);
            clearTimeout(aviso);
            if (ativo) {
                aoLer(ultima);
                temporizador = setTimeout(ler, INTERVALO);
            }
        }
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
