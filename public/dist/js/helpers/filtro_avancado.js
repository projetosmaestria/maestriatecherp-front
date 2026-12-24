import { api_get } from "./api/get.js";
import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Filtros avançados das listagens: o usuário monta condições ("Marca é um destes: Tigre, Amanco") em grupos
 * "todas" (E) ou "qualquer uma" (OU), vê quantos registros vão aparecer, aplica e pode salvar o filtro
 * (só para si ou para todos). Condições marcadas "perguntar ao usar" pedem o valor quando o filtro salvo é usado.
 *
 * A API valida tudo pelo catálogo de campos da tela (utils/filtro_avancado.js na API); aqui só se monta a definição:
 *   { op: "E" | "OU", itens: [ { campo, operador, valor, parametro?, perguntar?, rotulos? } | grupo ] }
 *
 * const filtro = criarFiltroAvancado({
 *   tela: "produtos",                       // tela em /filtro_salvo
 *   catalogo: "/produto/cadastro/filtros",  // campos, operadores, opções e atalhos
 *   nomeSingular: "produto", nomePlural: "produtos",
 *   painel: "#painel_filtro_avancado",      // container do painel (recolhível)
 *   botao: "#btnFiltroAvancado",            // abre/fecha o painel (mostra a quantidade de condições)
 *   menuSalvos: "#menu_filtros_salvos",     // .dropdown-menu com os filtros salvos e os prontos
 *   etiquetas: "#etiquetas_filtro_avancado",// condições aplicadas, removíveis
 *   contar: (definicao) => Promise<number>, // total com a definição + filtros da tela
 *   aoAplicar: (definicao | null) => {},    // recarrega a grid
 * });
 * Dentro de um formulário (ex.: montagem de Meus relatórios, general/custom_reports), sem aplicar nem salvar à parte:
 *   embutido: true, carregar: () => Promise<{ campos }>, aoMudar: () => {}
 *   fixo: true   só os valores das condições podem mudar (perguntas ao abrir um relatório)
 * filtro.rascunho() / filtro.pendencias(paraAplicar) / filtro.usar(definicao)
 *
 * filtro.definicao() / filtro.descricao() / filtro.estado() / filtro.restaurar(estado) / filtro.limpar()
 */

const MAX_NIVEIS = 3;
const MAX_CONDICOES = 30;
let sequencia = 0;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? d.split("-").reverse().join("/") : String(d ?? ""));
const numeroBr = (v) => (v === "" || v === null || v === undefined ? "" : Number(String(v).replace(",", ".")).toLocaleString("pt-BR", { maximumFractionDigits: 4 }));
const copia = (o) => JSON.parse(JSON.stringify(o));
const grupoVazio = (op = "E") => ({ op, itens: [] });
const ehGrupo = (item) => item && Array.isArray(item.itens);

export function criarFiltroAvancado(opcoes) {
    const $painel = $(opcoes.painel);
    const $botao = $(opcoes.botao);
    const $menu = $(opcoes.menuSalvos);
    const $etiquetas = $(opcoes.etiquetas);
    const plural = opcoes.nomePlural || "registros";
    const singular = opcoes.nomeSingular || "registro";

    let campos = new Map();
    let atalhos = [];
    let salvos = [];
    let edicao = grupoVazio();      // o que está no painel
    let aplicado = null;            // o que está filtrando a grid
    let carregado = null;           // filtro salvo em uso: { id, nome, compartilhado, pode_alterar }
    let temporizadorContagem = null;
    let pronto = null;

    /* ---------- catálogo ---------- */

    async function carregarCatalogo() {
        const resposta = await (opcoes.carregar ? opcoes.carregar() : api_get(opcoes.catalogo, {})).catch(() => null);
        const lista = resposta && Array.isArray(resposta.campos) ? resposta.campos : [];
        campos = new Map(lista.map((c) => [c.campo, c]));
        atalhos = resposta && Array.isArray(resposta.atalhos) ? resposta.atalhos : [];
        if (!opcoes.embutido) await carregarSalvos();
    }

    async function carregarSalvos() {
        const resposta = await api_get("/filtro_salvo/", { tela: opcoes.tela }).catch(() => null);
        salvos = resposta && Array.isArray(resposta.data) ? resposta.data : [];
        desenharMenu();
    }

    const operador = (campo, valor) => (campo ? campo.operadores.find((o) => o.valor === valor) : null);
    const precisaValor = (campo, op) => !!(campo && op && !(operador(campo, op) || {}).semValor);

    /* ---------- descrição (etiquetas, exportação, avisos) ---------- */

    function textoValor(c, campo) {
        const op = c.operador;
        const v = c.valor;
        if (campo.tipo === "lista") {
            const nomes = (Array.isArray(v) ? v : []).map((x) => (c.rotulos && c.rotulos[x]) || ((campo.opcoes || []).find((o) => String(o.valor) === String(x)) || {}).texto || x);
            return nomes.length > 3 ? `${nomes.slice(0, 3).join(", ")} e mais ${nomes.length - 3}` : nomes.join(", ");
        }
        if (op === "entre") {
            const [a, b] = Array.isArray(v) ? v : [];
            const f = campo.tipo === "data" ? dataBr : numeroBr;
            return `${f(a)} e ${f(b)}`;
        }
        if (op === "ultimos_dias" || op === "mais_de_dias") return `${v} ${Number(v) === 1 ? "dia" : "dias"}`;
        if (campo.tipo === "data") return dataBr(v);
        if (campo.tipo === "numero") return `${campo.unidade === "R$" ? "R$ " : ""}${numeroBr(v)}${campo.unidade && campo.unidade !== "R$" ? " " + campo.unidade : ""}`;
        return `"${v}"`;
    }

    function descreverCondicao(c) {
        const campo = campos.get(c.campo);
        if (!campo) return "";
        const op = operador(campo, c.operador);
        let parametro = "";
        if (campo.parametro) {
            const p = (campo.parametro.opcoes || []).find((o) => String(o.valor) === String(c.parametro));
            parametro = p ? ` (${p.texto})` : "";
        }
        if (campo.tipo === "sn") return `${campo.rotulo}: ${op ? op.rotulo : ""}`;
        const vazio = c.valor === undefined || c.valor === "" || c.valor === null || (Array.isArray(c.valor) && !c.valor.length);
        const valor = !precisaValor(campo, c.operador) ? "" : vazio && c.perguntar ? " ?" : ` ${textoValor(c, campo)}`;
        return `${campo.rotulo}${parametro} ${op ? op.rotulo : ""}${valor}`;
    }

    function descreverGrupo(g, raiz = true) {
        const partes = (g.itens || []).map((i) => (ehGrupo(i) ? descreverGrupo(i, false) : descreverCondicao(i))).filter(Boolean);
        const texto = partes.join(g.op === "OU" ? " ou " : " e ");
        return !raiz && partes.length > 1 ? `(${texto})` : texto;
    }

    function contarCondicoes(g) {
        return (g.itens || []).reduce((t, i) => t + (ehGrupo(i) ? contarCondicoes(i) : 1), 0);
    }

    /* ---------- validação ---------- */

    /** Problemas da definição; com `paraAplicar`, "perguntar ao usar" sem valor também é problema. */
    function problemas(g, paraAplicar) {
        const lista = [];
        const percorrer = (grupo) => grupo.itens.forEach((i) => {
            if (ehGrupo(i)) return percorrer(i);
            const campo = campos.get(i.campo);
            if (!campo) return lista.push({ item: i, texto: "Escolha o campo da condição" });
            if (!i.operador) return lista.push({ item: i, texto: `Escolha como comparar "${campo.rotulo}"` });
            if (campo.parametro && !i.parametro && (opcoes.embutido || !(i.perguntar && !paraAplicar))) lista.push({ item: i, texto: `Escolha o ${campo.parametro.rotulo.toLowerCase()} em "${campo.rotulo}"` });
            if (!precisaValor(campo, i.operador)) return;
            const v = i.valor;
            const faltando = v === undefined || v === null || v === "" || (Array.isArray(v) && (!v.length || v.some((x) => x === "" || x === null || x === undefined)));
            if (faltando && !(i.perguntar && !paraAplicar)) lista.push({ item: i, texto: `Informe o valor de "${campo.rotulo}"` });
        });
        percorrer(g);
        return lista;
    }

    /** Definição sem grupos vazios (o que vai para a API). */
    function limparDefinicao(g) {
        const itens = g.itens.map((i) => (ehGrupo(i) ? limparDefinicao(i) : i)).filter((i) => (ehGrupo(i) ? i.itens.length : i.campo));
        return { op: g.op, itens };
    }

    /* ---------- painel ---------- */

    function opcoesCampos(selecionado) {
        const grupos = new Map();
        campos.forEach((c) => {
            if (!grupos.has(c.grupo)) grupos.set(c.grupo, []);
            grupos.get(c.grupo).push(c);
        });
        let html = '<option value="">Escolha o campo…</option>';
        grupos.forEach((lista, nome) => {
            // Campo restrito (ex.: custos sem a permissão): aparece, mas não pode ser escolhido; `bloqueado` traz o motivo
            html += `<optgroup label="${escapar(nome)}">${lista.map((c) => `<option value="${c.campo}" ${c.campo === selecionado ? "selected" : ""}${c.bloqueado ? ` disabled title="${escapar(c.bloqueado)}"` : ""}>${escapar(c.rotulo)}${c.bloqueado ? " (sem permissão)" : ""}</option>`).join("")}</optgroup>`;
        });
        return html;
    }

    function htmlValor(c, campo, id) {
        if (!campo || !c.operador || !precisaValor(campo, c.operador)) return "";
        const v = c.valor;
        const unidade = campo.unidade ? `<span class="fa-unidade">${escapar(campo.unidade)}</span>` : "";
        if (campo.tipo === "lista") {
            const marcados = (Array.isArray(v) ? v : []).map(String);
            const opcoesHtml = campo.busca
                ? marcados.map((x) => `<option value="${escapar(x)}" selected>${escapar((c.rotulos && c.rotulos[x]) || x)}</option>`).join("")
                : (campo.opcoes || []).map((o) => `<option value="${escapar(o.valor)}" ${marcados.includes(String(o.valor)) ? "selected" : ""}>${escapar(o.texto)}</option>`).join("");
            return `<select class="form-control fa-valor-lista" id="${id}_valor" multiple aria-label="Valores">${opcoesHtml}</select>`;
        }
        if (c.operador === "ultimos_dias" || c.operador === "mais_de_dias") {
            return `<div class="fa-valor-linha"><input type="number" min="0" max="36500" step="1" class="form-control fa-valor-0" id="${id}_valor" value="${escapar(v ?? "")}" aria-label="Dias"><span class="fa-unidade">dias</span></div>`;
        }
        const tipoInput = campo.tipo === "data" ? "date" : campo.tipo === "numero" ? "number" : "text";
        const extra = campo.tipo === "numero" ? 'step="any"' : campo.tipo === "texto" ? 'maxlength="100"' : "";
        if (c.operador === "entre") {
            const [a, b] = Array.isArray(v) ? v : ["", ""];
            return `<div class="fa-valor-linha"><input type="${tipoInput}" ${extra} class="form-control fa-valor-0" id="${id}_valor" value="${escapar(a ?? "")}" aria-label="De">
                <span class="fa-unidade">e</span><input type="${tipoInput}" ${extra} class="form-control fa-valor-1" value="${escapar(b ?? "")}" aria-label="Até">${unidade}</div>`;
        }
        return `<div class="fa-valor-linha"><input type="${tipoInput}" ${extra} class="form-control fa-valor-0" id="${id}_valor" value="${escapar(v ?? "")}" aria-label="Valor"
            ${campo.ajuda ? `title="${escapar(campo.ajuda)}" placeholder="${campo.tipo === "texto" ? "Texto" : ""}"` : ""}>${unidade}</div>`;
    }

    function htmlCondicao(c) {
        const id = `fa_${++sequencia}`;
        c._id = id;
        const campo = campos.get(c.campo);
        if (opcoes.fixo) {
            return `
            <div class="form-group fa-condicao fa-fixa${c._pendente ? " fa-pendente" : ""}" data-id="${id}">
                <label for="${id}_valor">${escapar(descreverCondicao({ ...c, valor: "", perguntar: false }).trim())}</label>
                <div class="fa-valor">${htmlValor(c, campo, id)}</div>
            </div>`;
        }
        const ops = campo ? campo.operadores : [];
        const parametro = campo && campo.parametro
            ? `<select class="form-control fa-parametro" aria-label="${escapar(campo.parametro.rotulo)}"><option value="">${escapar(campo.parametro.rotulo)}…</option>
                ${(campo.parametro.opcoes || []).map((o) => `<option value="${o.valor}" ${String(o.valor) === String(c.parametro) ? "selected" : ""}>${escapar(o.texto)}</option>`).join("")}</select>`
            : "";
        const podePerguntar = campo && (precisaValor(campo, c.operador) || campo.parametro);
        return `
            <div class="fa-condicao${parametro ? " fa-com-param" : ""}${c._pendente ? " fa-pendente" : ""}" data-id="${id}">
                <div class="fa-campo"><select class="form-control fa-select-campo" aria-label="Campo">${opcoesCampos(c.campo)}</select></div>
                ${parametro ? `<div class="fa-param">${parametro}</div>` : ""}
                <div class="fa-operador"><select class="form-control fa-select-operador" aria-label="Comparação" ${campo ? "" : "disabled"}>
                    ${ops.map((o) => `<option value="${o.valor}" ${o.valor === c.operador ? "selected" : ""}>${escapar(o.rotulo)}</option>`).join("")}</select></div>
                <div class="fa-valor">${htmlValor(c, campo, id)}</div>
                <div class="fa-acoes-condicao">
                    ${podePerguntar ? `<button type="button" class="btn btn-sm ${c.perguntar ? "btn-warning" : "btn-light border"} fa-perguntar" aria-pressed="${c.perguntar ? "true" : "false"}"
                        title="Perguntar ao usar: o valor é pedido cada vez que o ${opcoes.embutido ? "relatório é aberto" : "filtro salvo é aplicado"}"><i class="fas fa-question"></i></button>` : ""}
                    <button type="button" class="btn btn-sm btn-light border fa-remover" title="Remover condição" aria-label="Remover condição"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>`;
    }

    function htmlGrupo(g, nivel) {
        const itens = g.itens.map((i) => (ehGrupo(i) ? htmlGrupo(i, nivel + 1) : htmlCondicao(i))).join("");
        const id = `fg_${++sequencia}`;
        g._id = id;
        if (opcoes.fixo) return itens;
        const seletor = `<select class="form-control form-control-sm fa-op" aria-label="Combinação"><option value="E" ${g.op !== "OU" ? "selected" : ""}>todas</option><option value="OU" ${g.op === "OU" ? "selected" : ""}>qualquer uma</option></select>`;
        const cabecalho = nivel === 1
            ? `<div class="fa-grupo-cabecalho">Mostrar ${escapar(plural)} que atendem ${seletor} das condições:</div>`
            : `<div class="fa-grupo-cabecalho">Grupo: atende ${seletor} das condições
                <button type="button" class="btn btn-sm btn-link text-danger fa-remover-grupo" title="Remover o grupo e as condições dele"><i class="fas fa-times"></i> Remover grupo</button></div>`;
        return `
            <div class="fa-grupo fa-nivel-${nivel}" data-id="${id}">
                ${cabecalho}
                <div class="fa-itens">${itens || (nivel === 1 ? `<p class="fa-vazio">Nenhuma condição. ${opcoes.embutido ? "O relatório traz tudo o que você pode ver no período." : "Adicione a primeira ou comece por um filtro pronto em <b>Filtros salvos</b>."}</p>` : "")}</div>
                <div class="fa-grupo-rodape">
                    <button type="button" class="btn btn-sm btn-link fa-add-condicao"><i class="fas fa-plus mr-1"></i>Adicionar condição</button>
                    ${nivel < MAX_NIVEIS ? `<button type="button" class="btn btn-sm btn-link fa-add-grupo" title="Um grupo junta condições com outra combinação (ex.: uma OU outra)"><i class="fas fa-layer-group mr-1"></i>Adicionar grupo</button>` : ""}
                </div>
            </div>`;
    }

    // Localiza o item (condição ou grupo) pelo id gerado no desenho
    function acharItem(id, g = edicao, pai = null) {
        if (g._id === id) return { item: g, pai };
        for (const i of g.itens) {
            if (i._id === id) return { item: i, pai: g };
            if (ehGrupo(i)) {
                const r = acharItem(id, i, g);
                if (r) return r;
            }
        }
        return null;
    }

    function desenhar() {
        $painel.find("select.select2-hidden-accessible").select2("destroy");
        const pergunta = carregado && carregado.perguntas ? `<div class="alert alert-warning py-2 fa-aviso-pergunta"><i class="fas fa-question-circle mr-1"></i>
            O filtro <b>${escapar(carregado.nome)}</b> pergunta: ${escapar(carregado.perguntas.join(", "))}. Preencha os campos destacados e clique em <b>Aplicar filtro</b>.</div>` : "";
        $painel.find(".fa-arvore").html(pergunta + htmlGrupo(edicao, 1));
        $painel.find(".fa-titulo-carregado").html(carregado
            ? `· <b>${escapar(carregado.nome)}</b>${carregado.compartilhado === "S" ? ' <span class="badge badge-light border">para todos</span>' : ""}`
            : "");
        iniciarSelects();
        agendarContagem();
    }

    function iniciarSelects() {
        if (!$.fn.select2) return;
        $painel.find(".fa-select-campo").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Escolha o campo…" });
        $painel.find(".fa-condicao").each(function () {
            const achado = acharItem($(this).data("id"));
            if (!achado) return;
            const c = achado.item;
            const campo = campos.get(c.campo);
            const $lista = $(this).find(".fa-valor-lista");
            if (!$lista.length || !campo) return;
            const config = { theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Escolha um ou mais…", closeOnSelect: false };
            if (campo.busca) {
                Object.assign(config, {
                    minimumInputLength: 0,
                    ajax: {
                        delay: 300,
                        transport: (params, sucesso, falha) => {
                            api_get(campo.busca.endpoint, { texto: params.data.term || "", limit: 20, offset: 0, ativo: "" }).then(sucesso).catch(falha);
                            return { abort() {} };
                        },
                        processResults: (r) => ({
                            results: (r && Array.isArray(r.data) ? r.data : []).map((x) => ({
                                id: String(x.codigo),
                                text: `${x.codigo} - ${x.nome_fantasia || x.razao_social || x.nome || x.descricao}${x.cidade ? ` (${x.cidade}/${x.estado || ""})` : ""}`,
                            })),
                        }),
                    },
                });
            }
            $lista.select2(config);
        });
    }

    function agendarContagem() {
        if (opcoes.embutido) return opcoes.aoMudar && opcoes.aoMudar();
        clearTimeout(temporizadorContagem);
        const $contagem = $painel.find(".fa-contagem");
        const def = limparDefinicao(edicao);
        if (!def.itens.length) return $contagem.text("");
        if (problemas(def, true).length) return $contagem.html('<span class="text-muted">Complete as condições para ver o total</span>');
        $contagem.html('<span class="spinner-border spinner-border-sm mr-1"></span> contando…');
        temporizadorContagem = setTimeout(async () => {
            const total = await Promise.resolve(opcoes.contar(def)).catch(() => null);
            if (total === null || total === undefined) return $contagem.html('<span class="text-danger">Não foi possível contar. Revise as condições.</span>');
            $contagem.html(`<b>${Number(total).toLocaleString("pt-BR")}</b> ${escapar(Number(total) === 1 ? singular : plural)} com estas condições e os filtros da tela`);
        }, 500);
    }

    // Lê os valores digitados da linha para a condição
    function lerValor($linha, c) {
        const campo = campos.get(c.campo);
        if (!campo || !precisaValor(campo, c.operador)) { delete c.valor; return; }
        const $lista = $linha.find(".fa-valor-lista");
        if ($lista.length) {
            c.valor = ($lista.val() || []).map(String);
            if (campo.busca) {
                c.rotulos = {};
                $lista.find("option:selected").each(function () { c.rotulos[this.value] = $(this).text(); });
            }
            return;
        }
        const a = $linha.find(".fa-valor-0").val();
        c.valor = c.operador === "entre" ? [a, $linha.find(".fa-valor-1").val()] : a;
    }

    function ligarEventos() {
        $painel.on("change", ".fa-select-campo", function () {
            const { item: c } = acharItem($(this).closest(".fa-condicao").data("id"));
            const campo = campos.get(this.value);
            c.campo = this.value;
            c.operador = campo ? campo.operadores[0].valor : "";
            delete c.valor; delete c.parametro; delete c.rotulos; delete c._pendente;
            desenhar();
            setTimeout(() => $painel.find(`[data-id="${c._id}"] .fa-valor input, [data-id="${c._id}"] .fa-parametro`).first().trigger("focus"));
        });
        $painel.on("change", ".fa-select-operador", function () {
            const { item: c } = acharItem($(this).closest(".fa-condicao").data("id"));
            const antes = c.operador;
            c.operador = this.value;
            // Troca entre valor único, intervalo e dias: o valor anterior não serve
            const formato = (op) => (op === "entre" ? "intervalo" : op === "ultimos_dias" || op === "mais_de_dias" ? "dias" : "simples");
            if (formato(antes) !== formato(c.operador)) delete c.valor;
            desenhar();
        });
        $painel.on("change", ".fa-parametro", function () {
            const { item: c } = acharItem($(this).closest(".fa-condicao").data("id"));
            c.parametro = this.value;
            agendarContagem();
        });
        $painel.on("input change", ".fa-valor input, .fa-valor select", function () {
            const $linha = $(this).closest(".fa-condicao");
            const { item: c } = acharItem($linha.data("id"));
            lerValor($linha, c);
            $linha.removeClass("fa-pendente");
            agendarContagem();
        });
        $painel.on("click", ".fa-perguntar", function () {
            const { item: c } = acharItem($(this).closest(".fa-condicao").data("id"));
            c.perguntar = !c.perguntar;
            $(this).toggleClass("btn-warning", c.perguntar).toggleClass("btn-light border", !c.perguntar).attr("aria-pressed", c.perguntar ? "true" : "false");
            agendarContagem();
        });
        $painel.on("click", ".fa-remover", function () {
            const { item, pai } = acharItem($(this).closest(".fa-condicao").data("id"));
            pai.itens.splice(pai.itens.indexOf(item), 1);
            desenhar();
        });
        $painel.on("click", ".fa-remover-grupo", function () {
            const { item, pai } = acharItem($(this).closest(".fa-grupo").data("id"));
            pai.itens.splice(pai.itens.indexOf(item), 1);
            desenhar();
        });
        $painel.on("change", ".fa-op", function () {
            const { item: g } = acharItem($(this).closest(".fa-grupo").data("id"));
            g.op = this.value;
            agendarContagem();
        });
        $painel.on("click", ".fa-add-condicao", function () {
            if (contarCondicoes(edicao) >= MAX_CONDICOES) return toastr["warning"](`O filtro aceita até ${MAX_CONDICOES} condições.`);
            const { item: g } = acharItem($(this).closest(".fa-grupo").data("id"));
            const nova = { campo: "", operador: "" };
            g.itens.push(nova);
            desenhar();
            setTimeout(() => $painel.find(`[data-id="${nova._id}"] .fa-select-campo`).select2("open"));
        });
        $painel.on("click", ".fa-add-grupo", function () {
            const { item: g } = acharItem($(this).closest(".fa-grupo").data("id"));
            g.itens.push({ op: g.op === "OU" ? "E" : "OU", itens: [{ campo: "", operador: "" }] });
            desenhar();
        });

        $painel.on("click", ".fa-aplicar", aplicar);
        $painel.on("click", ".fa-limpar", () => {
            edicao = grupoVazio();
            carregado = null;
            desenhar();
            if (aplicado) definirAplicado(null);
        });
        $painel.on("click", ".fa-salvar", salvar);
        $painel.on("click", ".fa-fechar", () => abrirPainel(false));

        $botao.on("click", () => abrirPainel(!$painel.is(":visible")));
        // select2 com jQuery 3.6 não põe o cursor na busca ao abrir: digitar já filtra a lista
        $painel.on("select2:open", () => setTimeout(() => {
            const busca = document.querySelector(".select2-container--open .select2-search__field");
            if (busca) busca.focus();
        }));

        $menu.on("click", "[data-salvo]", function (e) {
            e.preventDefault();
            const f = salvos.find((x) => String(x.id) === String($(this).data("salvo")));
            if (f) usarDefinicao(f.definicao, { id: f.id, nome: f.nome, compartilhado: f.compartilhado, pode_alterar: f.pode_alterar });
        });
        $menu.on("click", "[data-atalho]", function (e) {
            e.preventDefault();
            const a = atalhos[Number($(this).data("atalho"))];
            if (a) usarDefinicao(a.definicao, null, a.nome);
        });
        $menu.on("click", "[data-excluir]", async function (e) {
            e.preventDefault();
            e.stopPropagation();
            const f = salvos.find((x) => String(x.id) === String($(this).data("excluir")));
            if (!f) return;
            const ok = await Swal.fire({
                icon: "warning", title: "Excluir filtro", html: `Excluir o filtro <b>${escapar(f.nome)}</b>${f.compartilhado === "S" ? " (é usado por todos)" : ""}?`,
                showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
            });
            if (!ok.isConfirmed) return;
            const r = await api_requisicao("DELETE", `/filtro_salvo/${f.id}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o filtro");
            toastr["success"](r.mensagem || "Filtro excluído.");
            if (carregado && String(carregado.id) === String(f.id)) { carregado = null; desenhar(); }
            carregarSalvos();
        });

        $etiquetas.on("click", "[data-remover-etiqueta]", function () {
            const indice = Number($(this).data("remover-etiqueta"));
            const def = copia(aplicado);
            def.itens.splice(indice, 1);
            edicao = copia(def);
            carregado = null;
            desenhar();
            definirAplicado(def.itens.length ? def : null);
        });
        $etiquetas.on("click", "[data-editar-filtro]", () => abrirPainel(true));
    }

    function abrirPainel(abrir) {
        if (!abrir) $painel.find("select.select2-hidden-accessible").select2("close");
        if (abrir) {
            $painel.slideDown(150);
            if (!edicao.itens.length) $painel.find(".fa-add-condicao").first().trigger("click");
        } else {
            $painel.slideUp(150);
        }
        $botao.attr("aria-expanded", abrir ? "true" : "false").toggleClass("active", abrir);
    }

    // Cursor no que falta preencher: a lista de valores (aberta), o campo de valor ou o parâmetro
    function focarValor($linha) {
        const $lista = $linha.find(".fa-valor-lista.select2-hidden-accessible");
        if ($lista.length) return $lista.select2("open");
        $linha.find(".fa-parametro, .fa-valor input").first().trigger("focus");
    }

    /** Abre um filtro salvo ou pronto: com "perguntar ao usar", abre o painel pedindo os valores; senão aplica. */
    function usarDefinicao(definicao, salvo, nomeAtalho) {
        edicao = copia(definicao);
        const perguntas = [];
        const marcar = (g) => g.itens.forEach((i) => {
            if (ehGrupo(i)) return marcar(i);
            if (i.perguntar) {
                i._pendente = true;
                const campo = campos.get(i.campo);
                if (campo) perguntas.push(campo.rotulo);
            }
        });
        marcar(edicao);
        carregado = salvo ? { ...salvo, perguntas: perguntas.length ? perguntas : null } : nomeAtalho ? { nome: nomeAtalho, perguntas: perguntas.length ? perguntas : null } : null;
        desenhar();
        if (perguntas.length) {
            abrirPainel(true);
            setTimeout(() => focarValor($painel.find(".fa-pendente").first()), 250);
            return;
        }
        aplicar();
    }

    function aplicar() {
        const def = limparDefinicao(edicao);
        const lista = problemas(def, true);
        $painel.find(".fa-condicao").removeClass("fa-pendente");
        if (lista.length) {
            lista.forEach((p) => $painel.find(`[data-id="${p.item._id}"]`).addClass("fa-pendente"));
            Swal.fire({ icon: "warning", title: "Complete o filtro", html: `<ul class="text-left mb-0">${[...new Set(lista.map((p) => p.texto))].map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
                .then(() => focarValor($painel.find(".fa-pendente").first()));
            return;
        }
        if (carregado) carregado.perguntas = null;
        $painel.find(".fa-aviso-pergunta").remove();
        definirAplicado(def.itens.length ? def : null);
        if (def.itens.length) abrirPainel(false);
    }

    function definirAplicado(def) {
        aplicado = def ? copia(def) : null;
        desenharEtiquetas();
        const qtd = aplicado ? contarCondicoes(aplicado) : 0;
        $botao.find(".fa-qtd").text(qtd || "").toggleClass("d-none", !qtd);
        opcoes.aoAplicar(aplicado);
    }

    function desenharEtiquetas() {
        if (!aplicado) return $etiquetas.empty().addClass("d-none");
        const nome = carregado && carregado.nome ? `<span class="fa-etiqueta-nome"><i class="fas fa-filter mr-1"></i>${escapar(carregado.nome)}</span>` : "";
        const separador = aplicado.op === "OU" ? '<span class="fa-etiqueta-ligacao">ou</span>' : "";
        const itens = aplicado.itens.map((i, n) => `
            <span class="fa-etiqueta">${escapar(ehGrupo(i) ? descreverGrupo(i, false) : descreverCondicao(i))}
                <button type="button" class="close" data-remover-etiqueta="${n}" aria-label="Remover condição" title="Remover esta condição">&times;</button></span>`);
        $etiquetas.removeClass("d-none").html(`${nome}${itens.join(separador)}
            <button type="button" class="btn btn-sm btn-link p-0 ml-1" data-editar-filtro><i class="fas fa-pen mr-1"></i>Editar</button>`);
    }

    function desenharMenu() {
        const meus = salvos.filter((f) => f.meu);
        const outros = salvos.filter((f) => !f.meu);
        const item = (f) => `
            <a class="dropdown-item d-flex align-items-center justify-content-between fa-item-salvo" href="#" data-salvo="${f.id}">
                <span class="text-truncate">${escapar(f.nome)}${f.compartilhado === "S" && f.meu ? ' <i class="fas fa-users text-muted ml-1" title="Para todos"></i>' : ""}
                    ${!f.meu ? `<small class="d-block text-muted">por ${escapar(f.usuario_nome || "")}</small>` : ""}</span>
                ${f.pode_alterar ? `<button type="button" class="btn btn-sm btn-link text-danger p-0 ml-2" data-excluir="${f.id}" title="Excluir filtro" aria-label="Excluir filtro"><i class="fas fa-trash-alt"></i></button>` : ""}
            </a>`;
        $menu.html(`
            ${meus.length ? `<h6 class="dropdown-header">Meus filtros</h6>${meus.map(item).join("")}` : ""}
            ${outros.length ? `<h6 class="dropdown-header">Compartilhados</h6>${outros.map(item).join("")}` : ""}
            ${!meus.length && !outros.length ? '<span class="dropdown-item-text text-muted small">Nenhum filtro salvo ainda. Monte um em <b>Filtro avançado</b> e clique em <b>Salvar</b>.</span>' : ""}
            ${atalhos.length ? `<div class="dropdown-divider"></div><h6 class="dropdown-header">Prontos</h6>
                ${atalhos.map((a, n) => `<a class="dropdown-item" href="#" data-atalho="${n}"><i class="fas fa-bolt text-warning mr-2"></i>${escapar(a.nome)}</a>`).join("")}` : ""}`);
    }

    /* ---------- salvar ---------- */

    async function salvar() {
        const def = limparDefinicao(edicao);
        const lista = problemas(def, false);
        if (!def.itens.length) return Swal.fire({ icon: "info", title: "Filtro vazio", text: "Adicione ao menos uma condição antes de salvar." });
        if (lista.length) {
            lista.forEach((p) => $painel.find(`[data-id="${p.item._id}"]`).addClass("fa-pendente"));
            return Swal.fire({ icon: "warning", title: "Complete o filtro", html: `<p class="text-left">Preencha os valores ou marque <i class="fas fa-question"></i> <b>Perguntar ao usar</b>:</p><ul class="text-left mb-0">${[...new Set(lista.map((p) => p.texto))].map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
        }
        const atual = carregado && carregado.id && carregado.pode_alterar ? carregado : null;
        const resposta = await Swal.fire({
            title: atual ? "Salvar filtro" : "Salvar novo filtro",
            html: `
                <div class="text-left">
                    <label for="fa_nome" class="obrigatorio mb-1">Nome do filtro</label>
                    <input id="fa_nome" class="form-control mb-3" maxlength="80" value="${escapar(atual ? atual.nome : "")}" placeholder="Ex.: Tintas sem giro">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="fa_compartilhar" ${atual && atual.compartilhado === "S" ? "checked" : ""}>
                        <label class="custom-control-label" for="fa_compartilhar">Disponível para todos os usuários</label>
                    </div>
                    <p class="ajuda mt-2 mb-0">Todos poderão usar; só você (ou um supervisor) altera ou exclui.</p>
                </div>`,
            focusConfirm: false,
            showCancelButton: true,
            showDenyButton: !!atual,
            confirmButtonText: atual ? "Atualizar este filtro" : "Salvar",
            denyButtonText: "Salvar como novo",
            denyButtonColor: "#6b7280",
            cancelButtonText: "Voltar",
            didOpen: () => document.getElementById("fa_nome").focus(),
            preConfirm: () => lerFormulario(),
            preDeny: () => lerFormulario(),
        });
        if (resposta.isDismissed || !resposta.value) return;
        const dados = { ...resposta.value, tela: opcoes.tela, definicao: limparParaSalvar(def) };
        const novo = resposta.isDenied || !atual;
        const r = novo ? await api_requisicao("POST", "/filtro_salvo/", dados) : await api_requisicao("PUT", `/filtro_salvo/${atual.id}`, dados);
        if (!r.ok) {
            if (r.status === 422) return Swal.fire({ icon: "warning", title: "Não foi possível salvar o filtro", html: r.mensagem });
            return avisarErroApi(r, "Não foi possível salvar o filtro");
        }
        toastr["success"](r.mensagem || "Filtro salvo.");
        carregado = { id: novo ? r.dados.id : atual.id, nome: dados.nome, compartilhado: dados.compartilhado, pode_alterar: true };
        await carregarSalvos();
        desenhar();
        desenharEtiquetas();
    }

    function lerFormulario() {
        const nome = document.getElementById("fa_nome").value.trim();
        if (!nome) {
            Swal.showValidationMessage("Informe o nome do filtro.");
            return false;
        }
        return { nome, compartilhado: document.getElementById("fa_compartilhar").checked ? "S" : "N" };
    }

    // Sem os controles da tela (_id, _pendente)
    function limparParaSalvar(g) {
        return JSON.parse(JSON.stringify(g, (chave, valor) => (chave.startsWith("_") ? undefined : valor)));
    }

    /* ---------- início ---------- */

    if (opcoes.embutido) $painel.html('<div class="fa-arvore"></div>');
    else $painel.hide().html(`
        <div class="fa-painel-cabecalho">
            <h2 class="fa-titulo">Filtro avançado <span class="fa-titulo-carregado"></span></h2>
            <button type="button" class="close fa-fechar" aria-label="Fechar">&times;</button>
        </div>
        <div class="fa-arvore"></div>
        <div class="fa-painel-rodape">
            <div class="fa-contagem" aria-live="polite"></div>
            <div class="fa-botoes">
                <button type="button" class="btn btn-light border fa-limpar"><i class="fas fa-eraser mr-1"></i>Limpar</button>
                <button type="button" class="btn btn-outline-primary fa-salvar"><i class="fas fa-save mr-1"></i>Salvar…</button>
                <button type="button" class="btn btn-primary fa-aplicar"><i class="fas fa-check mr-1"></i>Aplicar filtro</button>
            </div>
        </div>`);
    ligarEventos();
    pronto = carregarCatalogo().then(() => desenhar());

    /** O que está no painel, sem os controles da tela. */
    const rascunho = () => {
        const def = limparDefinicao(edicao);
        return def.itens.length ? limparParaSalvar(def) : null;
    };

    return {
        pronto: () => pronto,
        rascunho,
        descreverRascunho: () => descreverGrupo(limparDefinicao(edicao)),
        /** O que falta preencher (textos); com `marcar`, destaca as condições no painel. */
        pendencias(paraAplicar = false, marcar = false) {
            const lista = problemas(edicao, paraAplicar);
            if (marcar) lista.forEach((p) => $painel.find(`[data-id="${p.item._id}"]`).addClass("fa-pendente"));
            return [...new Set(lista.map((p) => p.texto))];
        },
        async usar(definicao) {
            await pronto;
            edicao = definicao && definicao.itens ? copia(definicao) : grupoVazio();
            desenhar();
        },
        definicao: () => (aplicado ? limparParaSalvar(aplicado) : null),
        descricao: () => (aplicado ? `${carregado && carregado.nome ? carregado.nome + ": " : ""}${descreverGrupo(aplicado)}` : ""),
        estado: () => ({ aplicado: aplicado ? limparParaSalvar(aplicado) : null, carregado: carregado ? { ...carregado, perguntas: null } : null }),
        async restaurar(estado) {
            await pronto;
            if (!estado || !estado.aplicado) return;
            carregado = estado.carregado || null;
            edicao = copia(estado.aplicado);
            aplicado = copia(estado.aplicado);
            desenhar();
            desenharEtiquetas();
            const qtd = contarCondicoes(aplicado);
            $botao.find(".fa-qtd").text(qtd || "").toggleClass("d-none", !qtd);
        },
        limpar() {
            edicao = grupoVazio();
            aplicado = null;
            carregado = null;
            desenhar();
            desenharEtiquetas();
            $botao.find(".fa-qtd").text("").addClass("d-none");
        },
    };
}
