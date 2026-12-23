/*
 * Cadastros auxiliares do PPCP (App\Controllers\Ppcp\Cadastros): o que muda de um cadastro para outro na listagem
 * (index.js) e no formulário (form.js). API: controllers/ppcp/cadastros (um recurso por cadastro).
 *
 *   api        recurso da API (/celula_trabalho, /maquina...)
 *   tela       chave dos filtros salvos e das colunas da grid (TELAS da API)
 *   singular/plural/genero  textos do resumo e das mensagens
 *   subtitulo(r)  linha secundária da coluna principal da grid
 *   campos     campos do formulário: id -> tipo (texto | sn | numero | inteiro | busca | data)
 *   obrigatorios [[campo do foco, rótulo, (dados) => válido]]
 *   buscas     campos de busca (modal) do formulário
 *   listas     listas do formulário (ferramentas e conjuntos da máquina, ferramentas do conjunto)
 *   extras     campos próprios do formulário { coletar(), preencher(r), validar(d) -> [{ campo, texto }], iniciar({ modo, marcarAlterado }) }
 *   inativos   selects de opções (def.opcoes) cujo inativo aparece só para o registro que já o usa: campo -> campo do nome no registro
 *   maisAcoes(r)  grupos do menu "Mais ações" da linha ([[título, [[ação, ícone, texto]]]]; ação = data-aviso-<ação> da .tela)
 *   acao(acao, r) o que cada item do menu faz
 */
import { extrasHorario, horas } from "./horarios.js";
import { abrirTelaFiltrada, condicaoEm } from "../../helpers/acoes_registro.js";

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const codigoNome = (codigo, nome) => (Number(codigo) ? `${codigo} - ${textoValido(nome) || "(sem nome)"}` : "");
const qtd = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const numeroBr = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });

// Cartões dos modais de busca
const itemCelula = (r) => ({
    codigo: r.codigo,
    titulo: r.nome,
    subtitulo: r.tipo_texto,
    detalhes: [
        { icone: "fa-calendar-alt", texto: textoValido(r.nome_calendario) },
        { icone: "fa-cogs", texto: qtd(r.qtd_maquinas, "máquina", "máquinas") },
    ],
});
const itemMaquina = (r) => ({
    codigo: r.codigo,
    titulo: r.descricao,
    subtitulo: r.nome_celula ? `Célula ${r.nome_celula}` : "",
    detalhes: [{ icone: "fa-users", texto: qtd(r.n_operadores, "operador", "operadores") }],
});
const itemOperador = (r) => ({
    codigo: r.codigo,
    titulo: r.descricao,
    subtitulo: r.nome_colaborador && r.nome_colaborador !== r.descricao ? `Colaborador: ${r.nome_colaborador}` : "",
    selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
});
const itemFerramenta = (r) => ({
    codigo: r.codigo,
    titulo: r.descricao_produto || `Produto ${r.produto}`,
    subtitulo: [r.referencia ? `Ref. ${r.referencia}` : "", `Produto ${r.produto}`].filter(Boolean).join(" · "),
    detalhes: [
        { icone: "fa-hourglass-half", texto: Number(r.vida_util) ? `Vida útil ${numeroBr(r.vida_util)} ${String(r.tipo_vida || "").toLowerCase()}` : "" },
        { icone: "fa-boxes", texto: Number(r.quantidade) ? `Quantidade ${numeroBr(r.quantidade, 4)}` : "" },
    ],
});
const itemConjunto = (r) => ({
    codigo: r.codigo,
    titulo: r.descricao,
    subtitulo: [r.ref_conjunto ? `Ref. ${r.ref_conjunto}` : "", r.gabarito].filter(Boolean).join(" · "),
    detalhes: [{ icone: "fa-tools", texto: qtd(r.qtd_itens, "ferramenta", "ferramentas") }],
});
const itemProduto = (p) => ({
    codigo: p.codigo,
    titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
    subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
    detalhes: [
        { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
        { icone: "fa-barcode", texto: p.num_fabricante },
    ],
});
const itemColaborador = (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido || "", detalhes: [{ icone: "fa-envelope", texto: r.email }] });

const BUSCA_FERRAMENTA = {
    titulo: "Ferramenta", endpoint: "/ferramenta/", params: { ativo: "S" }, placeholder: "Produto, referência, código de barras ou código",
    ordem: { campo: "descricao_produto", ordem: "asc" }, item: itemFerramenta,
};

export const CADASTROS = {
    celulas: {
        api: "/celula_trabalho", tela: "ppcp_celulas", singular: "célula", plural: "células", genero: "a", ativo: true, foco: "nome",
        subtitulo: (r) => (r.dispositivo === "S" ? `Dispositivo ${r.dispositivo_tipo === "SERIAL" ? "serial" : "de rede"} conectado` : ""),
        prioridade: { nome: 1, codigo: 4, qtd_etapas: 5, ativo: 5 },
        campos: {
            nome: "texto", tipo: "texto", departamento: "texto", setor_estoque: "texto", calendario: "texto", tempo_celula: "texto", tipo_tempo: "texto", informar_perda: "sn",
            dispositivo: "sn", dispositivo_tipo: "texto", dispositivo_endereco: "texto", dispositivo_porta: "texto",
            impressora_tipo: "texto", impressora_endereco: "texto", impressora_linguagem: "texto",
        },
        padrao: { tipo: "I", tipo_tempo: "CONTINUO", informar_perda: "S", dispositivo: "N", dispositivo_tipo: "IP", impressora_tipo: "LOCAL", impressora_linguagem: "ZPL", tempo_celula: "00:00" },
        opcoes: { calendario: "calendarios", departamento: "departamentos", setor_estoque: "setores_estoque" },
        inativos: { calendario: "nome_calendario" },
        obrigatorios: [
            ["#nome", "Nome", (d) => d.nome],
            ["#calendario", "Horário de trabalho", (d) => d.calendario],
            ["#tempo_celula", "Tempo da célula no formato HH:MM (minutos de 00 a 59)", (d) => !d.tempo_celula || /^\d{1,3}:[0-5]\d$/.test(d.tempo_celula)],
            ["#dispositivo_endereco", "Endereço do dispositivo conectado", (d) => d.dispositivo !== "S" || d.dispositivo_endereco],
            ["#dispositivo_porta", "Porta do dispositivo (só números)", (d) => d.dispositivo_tipo !== "IP" || !d.dispositivo_porta || /^\d{1,5}$/.test(d.dispositivo_porta)],
            ["#impressora_endereco", "Nome do serviço de impressão", (d) => d.impressora_tipo !== "API" || d.impressora_endereco],
            ["#impressora_endereco", "Nome do serviço de impressão (só letras, números, ponto, sublinhado e hífen, até 50 caracteres)", (d) => d.impressora_tipo !== "API" || !d.impressora_endereco || /^[A-Za-z0-9._-]{1,50}$/.test(d.impressora_endereco)],
        ],
        // Dispositivo: dados só com a opção marcada; a porta só vale para conexão por rede (IP)
        aoMudar() {
            const ligado = $("#dispositivo").is(":checked");
            $("#grupo_dispositivo").toggleClass("d-none", !ligado);
            $("#grupo_porta").toggleClass("d-none", $("#dispositivo_tipo").val() !== "IP");
            // Impressora tipo API: o campo guarda o nome do serviço de impressão (agente-impressao), não um endereço
            const api = $("#impressora_tipo").val() === "API";
            $("#rotulo_impressora_endereco").text(api ? "Nome do serviço de impressão" : "Endereço da impressora");
            $("#impressora_endereco").attr("placeholder", api ? "Ex.: expedicao-1 (o mesmo nome do .env do agente)" : "Ex.: nome da impressora ou 192.168.0.60");
            $("#ajuda_impressora_endereco").toggleClass("d-none", !api);
        },
    },
    maquinas: {
        api: "/maquina", tela: "ppcp_maquinas", singular: "máquina", plural: "máquinas", genero: "a", ativo: true, foco: "descricao",
        subtitulo: (r) => [`Operação ${r.n_operacao}`, Number(r.qtd_conjuntos) ? qtd(r.qtd_conjuntos, "conjunto", "conjuntos") : ""].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, codigo: 4, celula: 5, ativo: 5 },
        campos: { descricao: "texto", celula_trab: "busca", n_operacao: "inteiro", n_operadores: "inteiro", exige_ferramenta: "sn" },
        padrao: { n_operacao: 1, n_operadores: 1, exige_ferramenta: "N", ferramentas: [], conjuntos: [] },
        nomes: { celula_trab: "nome_celula" },
        obrigatorios: [
            ["#descricao", "Descrição", (d) => d.descricao],
            ["#celula_trab-texto", "Célula de trabalho", (d) => d.celula_trab],
            ["#n_operacao", "Nº da operação (número inteiro maior que zero)", (d) => /^\d+$/.test(d.n_operacao) && Number(d.n_operacao) > 0],
            ["#n_operadores", "Nº de operadores (número inteiro maior que zero)", (d) => /^\d+$/.test(d.n_operadores) && Number(d.n_operadores) > 0],
        ],
        buscas: {
            celula_trab: {
                titulo: "Célula de trabalho", endpoint: "/celula_trabalho/", params: { ativo: "S" }, placeholder: "Nome ou código",
                ordem: { campo: "nome", ordem: "asc" }, item: itemCelula, texto: (r) => codigoNome(r.codigo, r.nome),
            },
        },
        listas: {
            ferramentas: {
                chave: "ferramenta", vazia: "Nenhuma ferramenta. Use \"Adicionar ferramenta\".", prioridade: true,
                busca: BUSCA_FERRAMENTA,
                linha: (i) => ({ codigo: i.ferramenta, titulo: i.descricao_produto || `Ferramenta ${i.ferramenta}`, subtitulo: [i.referencia ? `Ref. ${i.referencia}` : "", i.produto ? `Produto ${i.produto}` : ""].filter(Boolean).join(" · ") }),
                deBusca: (r) => ({ ferramenta: r.codigo, produto: r.produto, descricao_produto: r.descricao_produto, referencia: r.referencia }),
            },
            conjuntos: {
                chave: "conjunto", vazia: "Nenhum conjunto. Use \"Adicionar conjunto\".", prioridade: true,
                busca: { titulo: "Conjunto", endpoint: "/conjunto/", params: { ativo: "S" }, placeholder: "Descrição, referência ou código", ordem: { campo: "descricao", ordem: "asc" }, item: itemConjunto },
                linha: (i) => ({ codigo: i.conjunto, titulo: i.descricao || `Conjunto ${i.conjunto}`, subtitulo: i.ref_conjunto ? `Ref. ${i.ref_conjunto}` : "" }),
                deBusca: (r) => ({ conjunto: r.codigo, descricao: r.descricao, ref_conjunto: r.ref_conjunto }),
            },
        },
    },
    recursos: {
        api: "/recurso", tela: "ppcp_recursos", singular: "recurso", plural: "recursos", genero: "o", ativo: true, foco: "nome",
        subtitulo: (r) => [r.tipo_texto, r.nome_tipo].filter(Boolean).join(": "),
        prioridade: { nome: 1, codigo: 4, nome_tipo: 5, ativo: 5 },
        campos: { nome: "texto", tipo: "texto", cod_tipo: "busca", calendario: "texto" },
        padrao: { tipo: "M" },
        opcoes: { calendario: "calendarios" },
        inativos: { calendario: "nome_calendario" },
        nomes: { cod_tipo: "nome_tipo" },
        obrigatorios: [
            ["#nome", "Nome", (d) => d.nome],
            ["#cod_tipo-texto", "Máquina ou operador do recurso", (d) => d.cod_tipo],
        ],
        buscas: {
            // A busca segue o tipo escolhido: máquinas ou operadores ativos
            cod_tipo: () => ($("#tipo").val() === "O"
                ? { titulo: "Operador", endpoint: "/operador/", params: { ativo: "S" }, placeholder: "Descrição, colaborador ou código", ordem: { campo: "descricao", ordem: "asc" }, item: itemOperador, texto: (r) => codigoNome(r.codigo, r.descricao) }
                : { titulo: "Máquina", endpoint: "/maquina/", params: { ativo: "S" }, placeholder: "Descrição, célula ou código", ordem: { campo: "descricao", ordem: "asc" }, item: itemMaquina, texto: (r) => codigoNome(r.codigo, r.descricao) }),
        },
        aoMudar(evento) {
            $("#rotulo_cod_tipo").text($("#tipo").val() === "O" ? "Operador" : "Máquina");
            // Trocar o tipo apaga a máquina/operador escolhido (o código é de outro cadastro)
            if (evento && evento.target && evento.target.id === "tipo") {
                $("#cod_tipo").val("");
                $("#cod_tipo-texto").text("");
            }
        },
    },
    ferramentas: {
        api: "/ferramenta", tela: "ppcp_ferramentas", singular: "ferramenta", plural: "ferramentas", genero: "a", ativo: true, foco: "produto-texto",
        subtitulo: (r) => [r.produto ? `Produto ${r.produto}` : "", r.num_original ? `Ref. do produto ${r.num_original}` : ""].filter(Boolean).join(" · "),
        prioridade: { descricao_produto: 1, codigo: 4, referencia: 5, ativo: 5 },
        campos: { produto: "busca", referencia: "texto", quantidade: "numero", vida_util: "numero", tipo_vida: "texto", dt_aquisicao: "data", vida_acumulativa: "texto", custo_hora: "numero" },
        padrao: { tipo_vida: "Horas", quantidade: 1, vida_util: 0, custo_hora: 0 },
        nomes: { produto: "descricao_produto" },
        obrigatorios: [
            ["#produto-texto", "Produto da ferramenta", (d) => d.produto],
            ["#quantidade", "Quantidade (número de 0 a 999.999,9999)", (d) => !Number.isNaN(d.quantidade) && d.quantidade >= 0 && d.quantidade <= 999999.9999],
            ["#vida_util", "Vida útil (número de 0 a 999,99)", (d) => !Number.isNaN(d.vida_util) && d.vida_util >= 0 && d.vida_util <= 999.99],
            ["#custo_hora", "Custo por hora (número maior ou igual a zero)", (d) => !Number.isNaN(d.custo_hora) && d.custo_hora >= 0],
        ],
        buscas: {
            produto: {
                titulo: "Produto da ferramenta", endpoint: "/produto/cadastro", params: { ativo: "S" },
                placeholder: "Nome, referência, código de barras ou código", ordem: { campo: "descricao", ordem: "asc" },
                item: itemProduto, texto: (r) => codigoNome(r.codigo, r.descricao),
                // Como o desktop: o custo por hora começa com o custo médio do produto (se ainda estiver zerado)
                async aoEscolher(r, { api_requisicao, mostrarNumero, lerNumero }) {
                    if (lerNumero("custo_hora")) return;
                    const resultado = await api_requisicao("GET", "/produto/" + r.codigo);
                    if (resultado.ok && resultado.dados && Number(resultado.dados.custo_medio)) mostrarNumero("custo_hora", resultado.dados.custo_medio);
                },
            },
        },
    },
    conjuntos: {
        api: "/conjunto", tela: "ppcp_conjuntos", singular: "conjunto", plural: "conjuntos", genero: "o", ativo: true, foco: "descricao",
        subtitulo: (r) => [r.ref_conjunto ? `Ref. ${r.ref_conjunto}` : "", r.obs].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, codigo: 4, ref_conjunto: 5, ativo: 5 },
        campos: { descricao: "texto", ref_conjunto: "texto", gabarito: "texto", obs: "texto" },
        padrao: { itens: [] },
        obrigatorios: [
            ["#descricao", "Descrição", (d) => d.descricao],
            ["#btn_adicionar_itens", "Pelo menos uma ferramenta no conjunto", (d) => d.itens.length > 0],
            ["#lista_itens", "Quantidade total de cada ferramenta (número inteiro maior que zero)", (d) => d.itens.every((i) => /^\d+$/.test(String(i.quantidade)) && Number(i.quantidade) > 0)],
        ],
        listas: {
            itens: {
                chave: "ferramenta", vazia: "Nenhuma ferramenta. Use \"Adicionar ferramenta\" (pelo menos uma).", quantidade: "Qtde. total",
                busca: BUSCA_FERRAMENTA,
                linha: (i) => ({ codigo: i.ferramenta, titulo: i.descricao_produto || `Produto ${i.produto}`, subtitulo: [i.referencia ? `Ref. ${i.referencia}` : "", i.produto ? `Produto ${i.produto}` : "", !i.ferramenta ? "Produto sem cadastro de ferramenta" : ""].filter(Boolean).join(" · ") }),
                deBusca: (r) => ({ ferramenta: r.codigo, produto: r.produto, descricao_produto: r.descricao_produto, referencia: r.referencia, quantidade: 1 }),
            },
        },
    },
    motivos_perda: {
        api: "/motivo_perda", tela: "ppcp_motivos_perda", singular: "motivo", plural: "motivos", genero: "o", ativo: true, foco: "descricao",
        subtitulo: () => "",
        prioridade: { descricao: 1, codigo: 4, ativo: 5 },
        campos: { descricao: "texto" },
        padrao: {},
        obrigatorios: [["#descricao", "Descrição", (d) => d.descricao]],
    },
    operadores: {
        api: "/operador", tela: "ppcp_operadores", singular: "operador", plural: "operadores", genero: "o", ativo: true, foco: "descricao",
        subtitulo: (r) => (r.apelido_colaborador ? `Apelido ${r.apelido_colaborador}` : ""),
        prioridade: { descricao: 1, codigo: 4, ativo: 5 },
        campos: { descricao: "texto", operador: "busca" },
        padrao: { ativo: "S" },
        nomes: { operador: "nome_colaborador" },
        obrigatorios: [["#descricao", "Descrição", (d) => d.descricao]],
        buscas: {
            operador: {
                titulo: "Colaborador", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome, apelido ou código",
                ordem: { campo: "nome", ordem: "asc" }, item: itemColaborador, texto: (r) => codigoNome(r.codigo, r.nome),
                // Descrição vazia: usa o nome do colaborador
                aoEscolher(r) {
                    if (!$("#descricao").val().trim()) $("#descricao").val(r.nome);
                },
            },
        },
    },
};

// Horários de trabalho: menu Mais ações (células e recursos que usam, duplicar)
CADASTROS.horarios = {
    api: "/horario_trabalho", tela: "ppcp_horarios", singular: "horário", plural: "horários", genero: "o", ativo: true, foco: "descricao",
    subtitulo: (r) => (r.dias_texto ? `Trabalha: ${r.dias_texto}` : "Sem turnos cadastrados"),
    prioridade: { descricao: 1, horas_semana: 3, codigo: 4, ativo: 5 },
    campos: { descricao: "texto" },
    padrao: { dias: {} },
    obrigatorios: [["#descricao", "Descrição", (d) => d.descricao]],
    extras: extrasHorario,
    maisAcoes: () => [
        ["Quem usa", [["celulas", "fa-th-large", "Células que usam"], ["recursos", "fa-user-cog", "Recursos que usam"]]],
        ["Cadastro", [["novo", "fa-clone", "Duplicar horário"]]],
    ],
    acao(acao, r) {
        const rotulo = `${r.codigo} - ${String(r.descricao || "").trim()}`;
        const base = window.base_url || "";
        if (acao === "celulas") abrirTelaFiltrada({ chave: "ppcp_celulas", rota: "ppcp/cadastros/celulas", condicao: condicaoEm("calendario", r.codigo, rotulo), filtros: { texto: "", tipo: "", ativo: "" } });
        else if (acao === "recursos") abrirTelaFiltrada({ chave: "ppcp_recursos", rota: "ppcp/cadastros/recursos", condicao: condicaoEm("calendario", r.codigo, rotulo), filtros: { texto: "", tipo: "", ativo: "" } });
        else if (acao === "novo") location.href = `${base}/ppcp/cadastros/horarios/create?duplicar=${encodeURIComponent(r.codigo)}`;
    },
};

// Desenho das colunas próprias dos cadastros na grid
export const DESENHOS = {
    titulo: (c, r, def) => {
        const sub = def.subtitulo(r);
        // Selo de inativo junto ao nome (a coluna Situação pode ficar recolhida em telas estreitas)
        const selo = r.ativo === "N" ? ` <span class="badge badge-secondary align-middle">${def.genero === "a" ? "Inativa" : "Inativo"}</span>` : "";
        return `<div class="grid-titulo">${escapar(r[c.dado] || "—")}${selo}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    horas: (c, r) => `<span class="grid-numero">${horas(Number(r[c.dado]) || 0)}</span>`,
    vida: (c, r) => (Number(r.vida_util) ? `<span class="grid-numero">${numeroBr(r.vida_util)}</span> ${escapar(String(r.tipo_vida || "").toLowerCase())}` : '<span class="grid-subtitulo">—</span>'),
    situacao: (c, r, def) => {
        const a = def.genero === "a" ? "a" : "o";
        return r[c.dado] === "N" ? `<span class="badge badge-secondary">Inativ${a}</span>` : `<span class="badge badge-success">Ativ${a}</span>`;
    },
};
