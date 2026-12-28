import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { escapar, janela } from "./acoes_registro.js";
import { servidorProprio } from "./assistente_ia.js";

/*
 * Configurar IA: o colaborador escolhe o assistente dele (Claude ou ChatGPT), segue o passo a passo e testa a conexão com
 * o Maestria ERP. Usado em Cadastros > Colaboradores > Mais ações e em Assistentes conectados.
 *
 *   configurarIa(codigo)   abre a janela do colaborador (API /assistentes/configuracao/:colaborador e .../teste)
 *
 * Os passos seguem a ajuda oficial de cada assistente; os nomes dos botões ficam em inglês, como lá, com a tradução.
 */
const PERGUNTA = "Usando o Maestria ERP, quantos avisos não lidos eu tenho?";
const LINKS = { CLAUDE: "https://claude.ai/customize/connectors", CHATGPT: "https://chatgpt.com" };

// Texto simples, com **negrito** e {link}: a tela e o "Copiar passo a passo" usam os mesmos
const PASSOS = {
    CLAUDE: (endereco, nome) => [
        `Entre no Maestria ERP com o usuário de **${nome}** e deixe esta aba aberta.`,
        "Em outra aba do mesmo navegador, abra {link} e entre na sua conta do Claude.",
        "Clique em **Add** (adicionar) e em **Add custom connector** (conector personalizado).",
        `Cole o endereço ${endereco} e clique em **Continue** (continuar). Dê o nome Maestria ERP.`,
        "Em **Sign-in method** (forma de login), deixe **OAuth**. Clique em **Add** e depois em **Connect** (conectar).",
        `O Maestria ERP abre sozinho: confira se aparece ${nome} e clique em **Autorizar**.`,
        "Para usar: numa conversa do Claude, clique em **+**, abra **Connectors** (conectores) e ligue o Maestria ERP.",
    ],
    CHATGPT: (endereco, nome) => [
        `Entre no Maestria ERP com o usuário de **${nome}** e deixe esta aba aberta.`,
        "Em outra aba do mesmo navegador, no computador, abra {link} e entre na sua conta do ChatGPT.",
        "Abra **Plugins**, clique no botão **+** e em **Add custom MCP server** (servidor MCP personalizado).",
        `Dê o nome Maestria ERP e cole o endereço ${endereco} em **Connection** (conexão).`,
        "Escolha a autenticação **OAuth**, marque **I understand and want to continue** (entendo e quero continuar) e clique em **Create as a plugin** (criar).",
        `O Maestria ERP abre sozinho: confira se aparece ${nome} e clique em **Autorizar**.`,
        "Para usar: numa conversa do ChatGPT, digite **@** e escolha o Maestria ERP.",
    ],
};
const PLANOS = {
    CLAUDE: "Funciona em todos os planos do Claude; o gratuito aceita um conector. No Team e no Enterprise, o dono da organização adiciona o conector antes, em Organization settings > Connectors.",
    CHATGPT: "A OpenAI libera este recurso nos planos Business, Enterprise e Edu, só pelo navegador. O administrador da conta pode precisar liberar antes.",
};
const SITUACAO = { OK: ["fa-check-circle", "text-success", "Certo"], FALHA: ["fa-times-circle", "text-danger", "Corrigir"], PENDENTE: ["fa-clock", "text-muted", "Falta fazer"] };

const emHtml = (texto, chave) => escapar(texto).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace("{link}", `<a href="${LINKS[chave]}" target="_blank" rel="noopener">${LINKS[chave].replace("https://", "")}</a>`);
const emTexto = (texto, chave) => texto.replace(/\*\*/g, "").replace("{link}", LINKS[chave]);

async function copiar(texto, aviso) {
    try {
        await navigator.clipboard.writeText(texto);
    } catch (e) {
        // Navegador sem acesso à área de transferência (ex.: http na rede local). Dentro da janela, por causa do foco dela
        const $t = $("<textarea>").val(texto).css({ position: "fixed", opacity: 0 }).appendTo("#modal-acao-registro .modal-body");
        $t.trigger("select");
        document.execCommand("copy");
        $t.remove();
    }
    toastr["success"](aviso);
}

export async function configurarIa(codigo) {
    const url = `/assistentes/configuracao/${encodeURIComponent(codigo)}`;
    const [r, proprio] = await Promise.all([api_requisicao("GET", url), servidorProprio()]);
    if (!r.ok) {
        // API da empresa anterior ao Configurar IA
        if (proprio && proprio.falha && r.status === 404) return void Swal.fire({ icon: "info", title: "Ainda não disponível", text: proprio.falha, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return void avisarErroApi(r, "Não foi possível abrir a configuração da IA");
    }
    const { colaborador, assistentes } = r.dados;
    // Servidor da empresa desligado ou desatualizado: sem os passos, que não funcionariam
    const falha = proprio && proprio.falha;
    const endereco = falha ? null : proprio ? proprio.endereco : r.dados.endereco;
    const $m = janela("Configurar IA", escapar(colaborador.nome), "modal-lg");
    const conectado = assistentes.find((a) => a.conectado);
    let escolhido = conectado ? conectado.chave : "";
    const passos = () => PASSOS[escolhido](endereco, colaborador.nome);

    $m.find(".modal-body").html(`
        <p class="mb-3">Ligue o assistente de IA ao Maestria ERP e pergunte sobre vendas, estoque e financeiro em português. Ele só consulta, com o mesmo acesso que ${colaborador.proprio ? "você" : "o colaborador"} tem nas telas.</p>
        <fieldset class="mb-3"><legend class="h6 font-weight-bold">Qual IA ${colaborador.proprio ? "você" : "o colaborador"} usa?</legend>
            <div class="row">${assistentes.map((a) => `<div class="col-12 col-sm-6 mb-2"><label class="border rounded p-3 mb-0 w-100 h-100 font-weight-normal" style="cursor:pointer">
                <input type="radio" name="ia_assistente" value="${escapar(a.chave)}" class="mr-2" ${a.chave === escolhido ? "checked" : ""}><strong>${escapar(a.nome)}</strong> <span class="text-muted">(${escapar(a.empresa)})</span>
                ${a.conectado ? '<span class="badge badge-success ml-1">Conectado</span>' : ""}</label></div>`).join("")}</div>
            <p class="ajuda mb-0">Por enquanto, o Maestria ERP aceita só estes dois.</p></fieldset>
        <div id="ia_conteudo"></div>`);

    function desenhar() {
        const $c = $m.find("#ia_conteudo");
        if (!escolhido) return void $c.empty();
        const nome = assistentes.find((a) => a.chave === escolhido).nome;
        $c.html(`
            ${endereco ? `<h6 class="font-weight-bold">1. Conectar</h6>
                ${colaborador.proprio ? "" : `<div class="alert alert-info">A conexão é pessoal: quem faz estes passos é ${escapar(colaborador.nome)}, com o próprio usuário do Maestria ERP. Copie o passo a passo e envie.</div>`}
                <div class="input-group mb-3"><input type="text" class="form-control" readonly value="${escapar(endereco)}" aria-label="Endereço do Maestria ERP para o assistente">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="ia_copiar_endereco"><i class="far fa-copy mr-1"></i>Copiar endereço</button></div></div>
                <ol class="pl-3">${passos().map((p) => `<li class="mb-2">${emHtml(p, escolhido)}</li>`).join("")}</ol>
                <p class="ajuda">${escapar(PLANOS[escolhido])}</p>
                <button type="button" class="btn btn-light border mb-4" id="ia_copiar_passos"><i class="far fa-copy mr-1"></i>Copiar passo a passo</button>`
            : `<div class="alert alert-warning">${escapar(falha || "Os assistentes de IA ainda não foram ligados neste servidor, por isso não há endereço para conectar. Fale com o suporte da MaestriaTech.")}</div>`}
            <h6 class="font-weight-bold">${endereco ? "2. " : ""}Testar</h6>
            ${endereco ? `<p class="mb-2">Depois de conectar, pergunte no ${escapar(nome)}: <strong>${PERGUNTA}</strong> Em seguida, clique em testar.</p>` : ""}
            <button type="button" class="btn btn-primary" id="ia_testar"><i class="fas fa-plug mr-1"></i>Testar conexão</button>
            <div id="ia_resultado" class="mt-3" aria-live="polite"></div>`);
    }

    async function testar() {
        const chave = escolhido;
        const $b = $m.find("#ia_testar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Testando…');
        const [t, servidor] = await Promise.all([
            api_requisicao("GET", `${url}/teste?assistente=${chave}${proprio ? "&central=1" : ""}`, null, { silencioso: true }),
            proprio ? servidorProprio() : null,
        ]);
        $b.prop("disabled", false).html('<i class="fas fa-plug mr-1"></i>Testar de novo');
        if (chave !== escolhido) return; // trocou de assistente durante o teste
        if (!t.ok) return void avisarErroApi(t, "Não foi possível testar a conexão");
        if (servidor) {
            const motivo = servidor.falha || (servidor.endereco ? "" : "Os assistentes de IA ainda não foram ligados. Fale com o suporte da MaestriaTech.");
            t.dados.itens.unshift({ titulo: "Servidor da empresa", situacao: motivo ? "FALHA" : "OK", texto: motivo || "Ligado e atendendo pela central da MaestriaTech." });
            t.dados.pronto = t.dados.pronto && !motivo;
        }
        const falhou = t.dados.itens.some((i) => i.situacao === "FALHA");
        const [classe, resumo] = t.dados.pronto ? ["success", "Tudo certo: a IA está conectada e respondendo."]
            : falhou ? ["danger", "Há algo para corrigir antes de usar."] : ["warning", "Até aqui está certo. Falta concluir os passos marcados."];
        $m.find("#ia_resultado").html(`<div class="alert alert-${classe} py-2">${resumo}</div>
            <ul class="list-group">${t.dados.itens.map((i) => { const [icone, cor, texto] = SITUACAO[i.situacao]; return `<li class="list-group-item d-flex py-2">
                <i class="fas ${icone} ${cor} mr-2 mt-1" aria-hidden="true"></i><div><strong>${escapar(i.titulo)}</strong> <span class="${cor} small">${texto}</span><div class="small">${escapar(i.texto)}</div></div></li>`; }).join("")}</ul>`);
        $m.find("#ia_resultado")[0].scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    $m.on("change", "[name=ia_assistente]", function () { escolhido = this.value; desenhar(); })
        .on("click", "#ia_copiar_endereco", () => copiar(endereco, "Endereço copiado."))
        .on("click", "#ia_copiar_passos", () => copiar([
            `Como conectar o ${assistentes.find((a) => a.chave === escolhido).nome} ao Maestria ERP`, "",
            ...passos().map((p, i) => `${i + 1}. ${emTexto(p, escolhido)}`), "",
            `Para testar, pergunte: ${PERGUNTA}`, PLANOS[escolhido],
        ].join("\n"), "Passo a passo copiado."))
        .on("click", "#ia_testar", testar);
    desenhar();
}
