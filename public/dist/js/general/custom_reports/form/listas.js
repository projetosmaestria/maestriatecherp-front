import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Listas da montagem: colunas, grupos, totais e ordem das linhas. Cada uma lê e grava a parte dela em `def` e avisa com
 * aoMudar(); `cat` é o catálogo do assunto (GET /relatorios_personalizados/fontes/:fonte).
 */

const opcao = (valor, texto, atual) => `<option value="${escapar(valor)}" ${String(valor) === String(atual) ? "selected" : ""}>${escapar(texto)}</option>`;

/** Opções de campos separadas por assunto do cadastro. */
function opcoesCampos(campos, atual, vazio = "") {
    const grupos = new Map();
    campos.forEach((c) => { if (!grupos.has(c.grupo)) grupos.set(c.grupo, []); grupos.get(c.grupo).push(c); });
    return (vazio ? opcao("", vazio, atual) : "")
        + [...grupos].map(([nome, lista]) => `<optgroup label="${escapar(nome)}">${lista.map((c) => opcao(c.campo, c.rotulo, atual)).join("")}</optgroup>`).join("");
}

const botoes = (i, total, nome) => `
    <div class="cr-botoes">
        <button type="button" class="btn btn-sm btn-light border" data-mover="-1" data-i="${i}" ${i ? "" : "disabled"} title="Subir" aria-label="Subir ${escapar(nome)}"><i class="fas fa-arrow-up"></i></button>
        <button type="button" class="btn btn-sm btn-light border" data-mover="1" data-i="${i}" ${i < total - 1 ? "" : "disabled"} title="Descer" aria-label="Descer ${escapar(nome)}"><i class="fas fa-arrow-down"></i></button>
        <button type="button" class="btn btn-sm btn-light border" data-tirar data-i="${i}" title="Remover" aria-label="Remover ${escapar(nome)}"><i class="fas fa-times"></i></button>
    </div>`;

export function criarListas({ estado, aoMudar }) {
    const { def } = estado;
    const campo = (chave) => estado.cat.campos.find((c) => c.campo === chave);
    const limites = () => estado.cat.limites;
    const nomeTotal = (t) => {
        if (t.funcao === "contagem") return "Quantidade de registros";
        const c = campo(t.campo);
        if (!c) return "";
        return t.funcao === "distintos" ? c.distintos : ["soma", "razao"].includes(t.funcao) ? c.rotulo : `${nomeFuncao(t.funcao)} de ${c.rotulo.toLowerCase()}`;
    };
    const nomeFuncao = (f) => (estado.cat.funcoes.find((x) => x.valor === f) || { texto: f }).texto;

    /* ---------------- colunas */

    function colunas() {
        const usadas = new Set(def.colunas);
        const mostrar = !def.grupos.length || def.detalhe === "S";
        $("#cr_colunas").toggleClass("d-none", !mostrar);
        $("#cr_sem_colunas").toggleClass("d-none", mostrar);
        $("#lista_colunas").html(def.colunas.map((k, i) => `<li><span class="cr-nome">${escapar((campo(k) || { rotulo: k }).rotulo)}</span>${botoes(i, def.colunas.length, "coluna")}</li>`).join("")
            || '<li class="cr-lista-vazia">Nenhuma coluna. Escolha a primeira abaixo.</li>');
        $("#add_coluna").html(opcoesCampos(estado.cat.campos.filter((c) => !usadas.has(c.campo)), "", "Adicionar coluna…")).prop("disabled", def.colunas.length >= limites().colunas);
        ordem(mostrar);
    }

    /* ---------------- ordem das linhas */

    function ordem(mostrar) {
        $("#cr_ordem").toggleClass("d-none", !mostrar);
        $("#lista_ordem").html(def.ordem.map((o, i) => `<li>
            <select class="form-control form-control-sm" data-i="${i}" data-de="campo" aria-label="Ordenar por">${opcoesCampos(estado.cat.campos, o.campo)}</select>
            <select class="form-control form-control-sm cr-curto" data-i="${i}" data-de="direcao" aria-label="Sentido">${opcao("asc", "Crescente", o.direcao)}${opcao("desc", "Decrescente", o.direcao)}</select>
            ${botoes(i, def.ordem.length, "ordem")}</li>`).join(""));
        $("#add_ordem").toggleClass("d-none", def.ordem.length >= 3);
    }

    /* ---------------- grupos */

    // "nome|asc", "nome|desc" ou "<total>|desc": pelo total só quando o relatório não mostra as linhas
    function opcoesOrdemGrupo(g) {
        const atual = g.ordem === "total" ? `${g.total || 0}|${g.direcao || "desc"}` : `nome|${g.direcao || "asc"}`;
        const porTotal = def.detalhe === "S" ? "" : def.totais.map((t, i) => opcao(`${i}|desc`, `Maior ${nomeTotal(t)}`, atual) + opcao(`${i}|asc`, `Menor ${nomeTotal(t)}`, atual)).join("");
        return opcao("nome|asc", "Ordem crescente", atual) + opcao("nome|desc", "Ordem decrescente", atual) + porTotal;
    }
    function grupos() {
        const podem = estado.cat.campos.filter((c) => c.agrupa);
        $("#lista_grupos").html(def.grupos.map((g, i) => {
            const c = campo(g.campo);
            return `<li>
                <select class="form-control form-control-sm" data-i="${i}" data-de="campo" aria-label="Agrupar por">${opcoesCampos(podem, g.campo)}</select>
                ${c && c.tipo === "data" ? `<select class="form-control form-control-sm cr-curto" data-i="${i}" data-de="intervalo" aria-label="Intervalo">${estado.cat.intervalos.map((x) => opcao(x.valor, `Por ${x.texto.toLowerCase()}`, g.intervalo || "mes")).join("")}</select>` : ""}
                <select class="form-control form-control-sm cr-medio" data-i="${i}" data-de="ordem" aria-label="Ordem do grupo">${opcoesOrdemGrupo(g)}</select>
                ${botoes(i, def.grupos.length, "grupo")}</li>`;
        }).join("") || '<li class="cr-lista-vazia">Sem grupos: o relatório é uma lista única.</li>');
        $("#add_grupo").toggleClass("d-none", def.grupos.length >= limites().grupos);
        $("#cr_detalhe").toggleClass("d-none", !def.grupos.length);
        $("#detalhe").prop("checked", def.detalhe === "S");
    }

    /* ---------------- totais */

    function totais() {
        const podem = estado.cat.campos.filter((c) => c.funcoes.length);
        $("#lista_totais").html(def.totais.map((t, i) => {
            const c = campo(t.campo);
            return `<li>
                <select class="form-control form-control-sm" data-i="${i}" data-de="campo" aria-label="Totalizar">${opcao("", "Quantidade de registros", t.funcao === "contagem" ? "" : "-")}${opcoesCampos(podem, t.campo)}</select>
                ${c && c.funcoes.length > 1 ? `<select class="form-control form-control-sm cr-medio" data-i="${i}" data-de="funcao" aria-label="Cálculo">${c.funcoes.map((f) => opcao(f, nomeFuncao(f), t.funcao)).join("")}</select>` : ""}
                ${botoes(i, def.totais.length, "total")}</li>`;
        }).join("") || '<li class="cr-lista-vazia">Sem totais.</li>');
        $("#add_total").toggleClass("d-none", def.totais.length >= limites().totais);
    }

    /* ---------------- gráfico */

    const SOMAVEIS = ["soma", "contagem"];
    const chaveTotal = (t) => `${t.campo || ""}|${t.funcao}`;

    /** O gráfico precisa de um grupo e de um total; a pizza, de um total que se soma. */
    function grafico() {
        const pode = def.grupos.length && def.totais.length;
        $("#card_grafico").toggleClass("d-none", !pode);
        if (!pode) def.grafico = null;
        const g = def.grafico;
        const totais = g ? def.totais.filter((t) => g.tipo !== "pizza" || SOMAVEIS.includes(t.funcao)) : [];
        if (g && !totais.some((t) => chaveTotal(t) === chaveTotal(g))) {
            if (totais.length) Object.assign(g, { campo: totais[0].campo || null, funcao: totais[0].funcao });
            else { def.grafico = null; if (pode) toastr["info"]("A pizza precisa de um total de soma ou da quantidade de registros."); }
        }
        const atual = def.grafico;
        $("#grafico_tipo").html(opcao("", "Sem gráfico", atual ? atual.tipo : "") + estado.cat.graficos.map((x) => opcao(x.valor, x.texto, atual ? atual.tipo : "")).join(""));
        $("#cr_grafico_total").toggleClass("d-none", !atual);
        if (atual) $("#grafico_total").html(totais.map((t) => opcao(chaveTotal(t), nomeTotal(t), chaveTotal(atual))).join(""));
    }

    function desenhar() {
        // O total que ordenava um grupo pode ter saído
        def.grupos.forEach((g) => { if (g.ordem === "total" && (def.detalhe === "S" || !(g.total < def.totais.length))) { g.ordem = "nome"; g.direcao = "asc"; delete g.total; } });
        grupos(); totais(); colunas(); grafico();
    }
    const mudou = () => { desenhar(); aoMudar(); };

    /** Remove o total `i` ou troca dois de lugar sem perder o total que ordena os grupos. */
    function acompanharTotais(novoIndice) {
        def.grupos.forEach((g) => {
            if (g.ordem !== "total") return;
            const n = novoIndice(g.total);
            if (n === null) { g.ordem = "nome"; g.direcao = "asc"; delete g.total; } else g.total = n;
        });
    }

    function ligar() {
        const listas = { "#lista_colunas": "colunas", "#lista_ordem": "ordem", "#lista_grupos": "grupos", "#lista_totais": "totais" };
        Object.entries(listas).forEach(([sel, parte]) => {
            $(sel).on("click", "[data-mover]", function () {
                const i = $(this).data("i");
                const j = i + $(this).data("mover");
                const l = def[parte];
                [l[i], l[j]] = [l[j], l[i]];
                if (parte === "totais") acompanharTotais((n) => (n === i ? j : n === j ? i : n));
                const sentido = $(this).data("mover");
                mudou();
                const $alvo = $(sel).find(`[data-mover="${sentido}"][data-i="${j}"]`);
                ($alvo.is(":disabled") ? $(sel).find(`[data-mover="${-sentido}"][data-i="${j}"]`) : $alvo).trigger("focus");
            }).on("click", "[data-tirar]", function () {
                const i = $(this).data("i");
                def[parte].splice(i, 1);
                if (parte === "totais") acompanharTotais((n) => (n === i ? null : n > i ? n - 1 : n));
                if (parte === "grupos" && !def.grupos.length) def.detalhe = "N";
                mudou();
            });
        });
        $("#add_coluna").on("change", function () { if (this.value) { def.colunas.push(this.value); mudou(); $("#add_coluna").trigger("focus"); } });
        $("#add_ordem").on("click", () => {
            const livre = [...def.colunas, ...estado.cat.campos.map((c) => c.campo)].find((k) => !def.ordem.some((o) => o.campo === k));
            def.ordem.push({ campo: livre, direcao: "asc" });
            mudou();
        });
        $("#lista_ordem").on("change", "select", function () { def.ordem[$(this).data("i")][$(this).data("de")] = this.value; mudou(); });

        $("#add_grupo").on("click", () => {
            const livre = estado.cat.campos.find((c) => c.agrupa && !def.grupos.some((g) => g.campo === c.campo));
            if (!livre) return;
            def.grupos.push({ campo: livre.campo, ordem: "nome", direcao: "asc", ...(livre.tipo === "data" ? { intervalo: "mes" } : {}) });
            // Relatório agrupado precisa de um total
            if (!def.totais.length) def.totais.push({ funcao: "contagem" });
            mudou();
            $("#lista_grupos li:last select:first").trigger("focus");
        });
        $("#lista_grupos").on("change", "select", function () {
            const g = def.grupos[$(this).data("i")];
            const de = $(this).data("de");
            if (de === "ordem") {
                const [por, direcao] = this.value.split("|");
                g.direcao = direcao;
                if (por === "nome") { g.ordem = "nome"; delete g.total; } else { g.ordem = "total"; g.total = Number(por); }
            } else g[de] = this.value;
            if (de === "campo") { if (campo(g.campo).tipo === "data") g.intervalo = "mes"; else delete g.intervalo; }
            mudou();
        });
        $("#detalhe").on("change", function () { def.detalhe = this.checked ? "S" : "N"; mudou(); });

        $("#grafico_tipo").on("change", function () {
            const antes = def.grafico || { campo: def.totais[0].campo || null, funcao: def.totais[0].funcao };
            def.grafico = this.value ? { ...antes, tipo: this.value } : null;
            mudou();
        });
        $("#grafico_total").on("change", function () {
            const [c, funcao] = this.value.split("|");
            Object.assign(def.grafico, { campo: c || null, funcao });
            mudou();
        });

        $("#add_total").on("click", () => {
            const contagem = def.totais.some((t) => t.funcao === "contagem");
            const livre = estado.cat.campos.find((c) => c.funcoes.length && !def.totais.some((t) => t.campo === c.campo));
            if (!contagem) def.totais.push({ funcao: "contagem" });
            else if (livre) def.totais.push({ campo: livre.campo, funcao: livre.funcoes[0] });
            mudou();
            $("#lista_totais li:last select:first").trigger("focus");
        });
        $("#lista_totais").on("change", "select", function () {
            const i = $(this).data("i");
            if ($(this).data("de") === "funcao") def.totais[i].funcao = this.value;
            else def.totais[i] = this.value ? { campo: this.value, funcao: campo(this.value).funcoes[0] } : { funcao: "contagem" };
            mudou();
        });
    }

    return { ligar, desenhar };
}
