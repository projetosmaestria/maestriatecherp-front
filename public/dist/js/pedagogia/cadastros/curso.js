import { api_requisicao } from "../../helpers/api/requisicao.js";
import { buscarDisciplina, horasMinutos } from "../../helpers/buscas/disciplina.js";

/*
 * Cadastro de cursos (app/Views/pedagogia/cadastros/campos/cursos.php): listas de pacotes, disciplinas, condições de
 * parcelamento e empresas, as regras do desktop (u_cadastrocurso.pas) e a prévia da listagem (GET /curso/:id/resumo).
 *
 *   Modular: as disciplinas ficam dentro dos pacotes do curso; cada pacote (inteiro ou por sub-pacote) precisa de uma
 *            disciplina. Regular: sem pacotes e sempre com avaliação por disciplina.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const numero = (v) => {
    let t = String(v ?? "").trim();
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return t === "" ? NaN : Number(t);
};
const br = (v, casas = 2) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) : "");
const chavePacote = (p) => `${Number(p.pacote)}|${Number(p.sub_pacote) || 0}`;

const estado = { pacotes: [], disciplinas: [], condicoes: [], empresas: [] };
let opcoes = { pacotes: [], subpacotes: [], condicoes: [], empresas: [] };
let leitura = false;
let alterou = () => {};

const modular = () => $("#formato").val() === "MODULAR";
const nomePacote = (p) => (Number(p.sub_pacote) ? `${p.nome_pacote} > ${p.nome_sub_pacote}` : `${p.nome_pacote} (pacote inteiro)`);

/* ---------- pacotes ---------- */

function desenharPacotes() {
    const itens = estado.pacotes;
    $("#qtd_pacotes").text(itens.length || "");
    if (!itens.length) {
        $("#lista_pacotes").html(`<p class="text-muted mb-2">${leitura ? "Nenhum pacote." : "Nenhum pacote. Use \"Adicionar pacote\"."}</p>`);
        return;
    }
    $("#lista_pacotes").html(`<ul class="list-group mb-2">${itens.map((p, i) => `
        <li class="list-group-item d-flex align-items-center flex-wrap" style="gap:.5rem">
            <div class="flex-grow-1" style="min-width:10rem">
                <div class="grid-titulo">${esc(p.nome_pacote)}</div>
                <div class="grid-subtitulo">${Number(p.sub_pacote) ? `Sub-pacote: ${esc(p.nome_sub_pacote)}` : "Pacote inteiro"}</div>
            </div>
            <span class="badge badge-light border">${estado.disciplinas.filter((d) => chavePacote(d) === chavePacote(p)).length} disciplina(s)</span>
            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-light border text-danger remover-pacote" data-indice="${i}" title="Retirar o pacote do curso"><i class="fas fa-times"></i></button>`}
        </li>`).join("")}</ul>`);
}

async function adicionarPacote() {
    const pacotes = opcoes.pacotes.filter((p) => p.ativo !== "N");
    if (!pacotes.length) {
        Swal.fire({ icon: "info", title: "Nenhum pacote ativo", text: "Cadastre os pacotes em Cursos > Pacotes." });
        return;
    }
    const { value } = await Swal.fire({
        title: "Adicionar pacote",
        html: `<div class="text-left">
            <label for="sw_pacote" class="d-block">Pacote</label>
            <select id="sw_pacote" class="form-control mb-3">${pacotes.map((p) => `<option value="${p.valor}">${esc(p.texto)}</option>`).join("")}</select>
            <label for="sw_sub" class="d-block">Entra como</label>
            <select id="sw_sub" class="form-control"></select>
            <div class="ajuda mt-1">Pacote inteiro ou só os sub-pacotes escolhidos (segure Ctrl para marcar mais de um).</div></div>`,
        showCancelButton: true, confirmButtonText: "Adicionar", cancelButtonText: "Cancelar", focusConfirm: false,
        didOpen: () => {
            const trocar = () => {
                const subs = opcoes.subpacotes.filter((s) => String(s.pacote) === $("#sw_pacote").val() && s.ativo !== "N");
                $("#sw_sub").prop("multiple", subs.length > 0).attr("size", subs.length ? Math.min(subs.length + 1, 6) : null)
                    .html(`<option value="0" selected>Pacote inteiro</option>${subs.map((s) => `<option value="${s.valor}">${esc(s.texto)}</option>`).join("")}`);
            };
            $("#sw_pacote").on("change", trocar);
            trocar();
        },
        preConfirm: () => {
            const subs = [].concat($("#sw_sub").val() || ["0"]).map(Number);
            if (subs.includes(0) && subs.length > 1) {
                Swal.showValidationMessage("Escolha o pacote inteiro ou os sub-pacotes, não os dois.");
                return false;
            }
            return { pacote: Number($("#sw_pacote").val()), subs };
        },
    });
    if (!value) return;
    const p = opcoes.pacotes.find((x) => Number(x.valor) === value.pacote);
    const jaInteiro = estado.pacotes.some((x) => Number(x.pacote) === value.pacote && !Number(x.sub_pacote));
    const jaPorSub = estado.pacotes.some((x) => Number(x.pacote) === value.pacote && Number(x.sub_pacote));
    if ((value.subs[0] === 0 && jaPorSub) || (value.subs[0] !== 0 && jaInteiro)) {
        Swal.fire({ icon: "warning", title: "Um jeito só por pacote", text: `O pacote ${p.texto} já está no curso ${jaInteiro ? "inteiro" : "por sub-pacotes"}. Retire-o antes para trocar.` });
        return;
    }
    value.subs.forEach((sub) => {
        const s = opcoes.subpacotes.find((x) => Number(x.valor) === sub);
        const novo = { pacote: value.pacote, sub_pacote: sub, nome_pacote: p.texto, nome_sub_pacote: s ? s.texto : "" };
        if (!estado.pacotes.some((x) => chavePacote(x) === chavePacote(novo))) estado.pacotes.push(novo);
    });
    desenharPacotes();
    desenharDisciplinas();
    alterou();
}

/* ---------- disciplinas ---------- */

function opcoesPacoteDisciplina(d) {
    return `<option value="">Escolha o pacote</option>${estado.pacotes.map((p) => `<option value="${chavePacote(p)}"${chavePacote(p) === chavePacote(d) ? " selected" : ""}>${esc(nomePacote(p))}</option>`).join("")}`;
}

function desenharDisciplinas() {
    const itens = estado.disciplinas;
    $("#qtd_disciplinas").text(itens.length || "");
    const carga = itens.reduce((s, d) => s + (Number(d.carga_minutos) || 0), 0);
    $("#resumo_carga").html(itens.length ? `<p class="ajuda mb-2"><i class="fas fa-clock mr-1"></i>Carga horária do curso: <strong>${horasMinutos(carga)}</strong> (soma da duração das aulas das ${itens.length} disciplinas).</p>` : "");
    if (!itens.length) {
        $("#lista_disciplinas").html(`<p class="text-muted mb-2">${leitura ? "Nenhuma disciplina." : "Nenhuma disciplina. Use \"Adicionar disciplina\"."}</p>`);
        return;
    }
    const comPacote = modular();
    const dis = leitura ? "disabled" : "";
    $("#lista_disciplinas").html(`<ul class="list-group mb-2">${itens.map((d, i) => `
        <li class="list-group-item">
            <div class="d-flex align-items-start flex-wrap" style="gap:.5rem">
                <span class="badge badge-light border mt-1" title="Prioridade">${i + 1}º</span>
                <div class="flex-grow-1" style="min-width:10rem">
                    <div class="grid-titulo">${esc(d.nome_disciplina)}${d.sigla_disciplina ? ` <small class="text-muted">${esc(d.sigla_disciplina)}</small>` : ""}</div>
                    <div class="grid-subtitulo">${Number(d.qtd_aulas) ? `${d.qtd_aulas} aula(s) · ${horasMinutos(d.carga_minutos)}` : "Sem aulas cadastradas"}</div>
                </div>
                ${leitura ? "" : `<div class="btn-group btn-group-sm flex-shrink-0">
                    <button type="button" class="btn btn-light border mover-disciplina" data-indice="${i}" data-passo="-1" title="Subir na prioridade" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                    <button type="button" class="btn btn-light border mover-disciplina" data-indice="${i}" data-passo="1" title="Descer na prioridade" ${i === itens.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                    <button type="button" class="btn btn-light border text-danger remover-disciplina" data-indice="${i}" title="Retirar a disciplina"><i class="fas fa-times"></i></button>
                </div>`}
            </div>
            <div class="row mt-2">
                ${comPacote ? `<div class="col-12 col-md-6"><label class="small text-muted mb-0" for="disc_pacote_${i}">Pacote</label>
                    <select class="form-control form-control-sm disc-pacote" id="disc_pacote_${i}" data-indice="${i}" ${dis}>${opcoesPacoteDisciplina(d)}</select></div>` : ""}
                <div class="col-6 col-md-3"><label class="small text-muted mb-0" for="disc_media_${i}">Média mínima</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm disc-media" id="disc_media_${i}" data-indice="${i}" value="${esc(br(d.media))}" ${dis}></div>
                <div class="col-6 col-md-3"><label class="small text-muted mb-0" for="disc_freq_${i}">Frequência mínima (%)</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm disc-freq" id="disc_freq_${i}" data-indice="${i}" value="${esc(br(d.frequencia))}" ${dis}></div>
            </div>
        </li>`).join("")}</ul>`);
}

function adicionarDisciplina() {
    buscarDisciplina({
        titulo: "Adicionar disciplina",
        aoSelecionar: (r) => {
            if (estado.disciplinas.some((d) => Number(d.disciplina) === Number(r.codigo))) {
                toastr["info"]("Esta disciplina já está no curso.");
                return;
            }
            // Modular com um pacote só: a disciplina já entra nele
            const unico = modular() && estado.pacotes.length === 1 ? estado.pacotes[0] : null;
            estado.disciplinas.push({
                disciplina: r.codigo, nome_disciplina: r.descricao, sigla_disciplina: r.sigla, qtd_aulas: r.qtd_aulas, carga_minutos: r.carga_minutos,
                pacote: unico ? unico.pacote : 0, sub_pacote: unico ? unico.sub_pacote : 0, media: 7, frequencia: 75,
            });
            desenharDisciplinas();
            desenharPacotes();
            alterou();
        },
    });
}

/* ---------- condições de parcelamento ---------- */

function desenharCondicoes() {
    const itens = estado.condicoes;
    $("#qtd_condicoes").text(itens.length || "");
    if (!itens.length) {
        $("#lista_condicoes").html(`<p class="text-muted mb-2">${leitura ? "Nenhuma condição." : "Nenhuma condição. Use \"Adicionar condição\"."}</p>`);
        return;
    }
    const dis = leitura ? "disabled" : "";
    $("#lista_condicoes").html(`<ul class="list-group mb-2">${itens.map((c, i) => `
        <li class="list-group-item">
            <div class="d-flex align-items-center flex-wrap" style="gap:.5rem">
                <div class="grid-titulo flex-grow-1">${esc(c.nome_condicao)}</div>
                <div class="custom-control custom-radio">
                    <input type="radio" class="custom-control-input cond-padrao" name="cond_padrao" id="cond_padrao_${i}" data-indice="${i}" ${c.padrao === "S" ? "checked" : ""} ${dis}>
                    <label class="custom-control-label" for="cond_padrao_${i}">Padrão</label>
                </div>
                ${leitura ? "" : `<button type="button" class="btn btn-sm btn-light border text-danger remover-condicao" data-indice="${i}" title="Retirar a condição"><i class="fas fa-times"></i></button>`}
            </div>
            <div class="row mt-2">
                <div class="col-12 col-md-4"><label class="small text-muted mb-0" for="cond_tipo_${i}">Desconto de pontualidade</label>
                    <select class="form-control form-control-sm cond-tipo" id="cond_tipo_${i}" data-indice="${i}" ${dis}>
                        <option value="VALOR"${c.tipo_desconto !== "PERCENTUAL" ? " selected" : ""}>Valor (R$)</option>
                        <option value="PERCENTUAL"${c.tipo_desconto === "PERCENTUAL" ? " selected" : ""}>Percentual (%)</option>
                    </select></div>
                <div class="col-6 col-md-4"><label class="small text-muted mb-0" for="cond_valor_${i}">${c.tipo_desconto === "PERCENTUAL" ? "Percentual" : "Valor"} do desconto</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm cond-valor" id="cond_valor_${i}" data-indice="${i}" value="${esc(br(c.valor))}" ${dis}></div>
                <div class="col-6 col-md-4"><label class="small text-muted mb-0" for="cond_carencia_${i}">Carência (dias)</label>
                    <input type="number" min="0" max="999" step="1" inputmode="numeric" class="form-control form-control-sm cond-carencia" id="cond_carencia_${i}" data-indice="${i}" value="${esc(c.carencia)}" ${dis}></div>
            </div>
        </li>`).join("")}</ul>`);
}

async function adicionarCondicao() {
    const livres = opcoes.condicoes.filter((c) => c.ativo !== "N" && !estado.condicoes.some((x) => Number(x.tipo_condicao) === Number(c.valor)));
    if (!livres.length) {
        Swal.fire({ icon: "info", title: "Nenhuma condição disponível", text: "Todas as condições de parcelamento ativas já estão no curso." });
        return;
    }
    const { value } = await Swal.fire({
        title: "Adicionar condição",
        html: `<div class="text-left"><label for="sw_cond" class="d-block">Tipo de condição de parcelamento</label>
            <select id="sw_cond" class="form-control">${livres.map((c) => `<option value="${c.valor}">${esc(c.texto)}</option>`).join("")}</select>
            <div class="ajuda mt-1">O desconto começa com o sugerido no tipo de condição; ajuste depois na lista.</div></div>`,
        showCancelButton: true, confirmButtonText: "Adicionar", cancelButtonText: "Cancelar", focusConfirm: false,
        preConfirm: () => Number($("#sw_cond").val()),
    });
    if (!value) return;
    const c = opcoes.condicoes.find((x) => Number(x.valor) === value);
    estado.condicoes.push({
        tipo_condicao: c.valor, nome_condicao: c.texto, tipo_desconto: c.tipo_desconto || "VALOR",
        valor: Number(c.valor_desconto) || 0, carencia: Number(c.carencia) || 0, padrao: estado.condicoes.length ? "N" : "S",
    });
    desenharCondicoes();
    alterou();
}

/* ---------- empresas ---------- */

function desenharEmpresas() {
    const marcadas = new Set(estado.empresas.map(Number));
    // Empresas do curso não liberadas ao usuário: aparecem, sem poder mudar (a API as mantém)
    const liberadas = new Set(opcoes.empresas.map((e) => Number(e.valor)));
    const outras = (estado.ocultas || []).filter((e) => !liberadas.has(Number(e.empresa)));
    $("#qtd_empresas").text(marcadas.size || "");
    const caixa = (valor, texto, marcada, bloqueada) => `
        <div class="col-12 col-md-6"><div class="custom-control custom-checkbox mb-1">
            <input type="checkbox" class="custom-control-input empresa-curso" id="empresa_${valor}" value="${valor}" ${marcada ? "checked" : ""} ${leitura || bloqueada ? "disabled" : ""}>
            <label class="custom-control-label" for="empresa_${valor}">${esc(texto)}${bloqueada ? ' <small class="text-muted">(não liberada para você)</small>' : ""}</label>
        </div></div>`;
    $("#lista_empresas").html(opcoes.empresas.map((e) => caixa(e.valor, e.texto, marcadas.has(Number(e.valor)), false)).join("")
        + outras.map((e) => caixa(e.empresa, e.nome_empresa, true, true)).join("")
        || '<p class="text-muted col-12 mb-2">Nenhuma empresa liberada para você.</p>');
}

/* ---------- formato ---------- */

function aplicarFormato() {
    const mod = modular();
    $("#card_pacotes").toggleClass("d-none", !mod);
    if (!mod) $("#tipo_avaliacao").val("POR DISCIPLINA");
    $("#tipo_avaliacao").prop("disabled", leitura || !mod);
    $("#ajuda_avaliacao").toggleClass("d-none", mod);
    desenharDisciplinas();
}

/* ---------- módulo usado por form.js ---------- */

export const extrasCurso = {
    async iniciar({ modo, marcarAlterado, opcoes: lidas }) {
        leitura = modo === "view";
        alterou = marcarAlterado;
        opcoes = { ...opcoes, ...lidas };
        if (leitura) return;
        $("#btn_add_pacotes").on("click", adicionarPacote);
        $("#btn_add_disciplinas").on("click", adicionarDisciplina);
        $("#btn_add_condicoes").on("click", adicionarCondicao);
        $("#formato").on("change", () => {
            if (!modular() && estado.pacotes.length) toastr["info"]("Curso regular não usa pacotes: os pacotes da lista serão retirados ao salvar.");
            aplicarFormato();
        });
        const $f = $("#form-cadastro");
        $f.on("click", ".remover-pacote", function () {
            const p = estado.pacotes.splice(Number($(this).data("indice")), 1)[0];
            estado.disciplinas.forEach((d) => { if (chavePacote(d) === chavePacote(p)) { d.pacote = 0; d.sub_pacote = 0; } });
            desenharPacotes();
            desenharDisciplinas();
            alterou();
        });
        $f.on("click", ".remover-disciplina", function () {
            estado.disciplinas.splice(Number($(this).data("indice")), 1);
            desenharDisciplinas();
            desenharPacotes();
            alterou();
        });
        $f.on("click", ".mover-disciplina", function () {
            const i = Number($(this).data("indice"));
            const j = i + Number($(this).data("passo"));
            if (j < 0 || j >= estado.disciplinas.length) return;
            [estado.disciplinas[i], estado.disciplinas[j]] = [estado.disciplinas[j], estado.disciplinas[i]];
            desenharDisciplinas();
            alterou();
        });
        $f.on("change", ".disc-pacote", function () {
            const d = estado.disciplinas[Number($(this).data("indice"))];
            const [pacote, sub] = String($(this).val() || "0|0").split("|").map(Number);
            d.pacote = pacote; d.sub_pacote = sub;
            desenharPacotes();
        });
        $f.on("input change", ".disc-media", function () { estado.disciplinas[Number($(this).data("indice"))].media = $(this).val(); });
        $f.on("input change", ".disc-freq", function () { estado.disciplinas[Number($(this).data("indice"))].frequencia = $(this).val(); });
        $f.on("click", ".remover-condicao", function () {
            estado.condicoes.splice(Number($(this).data("indice")), 1);
            desenharCondicoes();
            alterou();
        });
        $f.on("change", ".cond-tipo", function () {
            estado.condicoes[Number($(this).data("indice"))].tipo_desconto = $(this).val();
            desenharCondicoes();
        });
        $f.on("input change", ".cond-valor", function () { estado.condicoes[Number($(this).data("indice"))].valor = $(this).val(); });
        $f.on("input change", ".cond-carencia", function () { estado.condicoes[Number($(this).data("indice"))].carencia = $(this).val(); });
        $f.on("change", ".cond-padrao", function () {
            estado.condicoes.forEach((c, i) => { c.padrao = i === Number($(this).data("indice")) ? "S" : "N"; });
        });
        $f.on("change", ".empresa-curso", function () {
            const id = Number(this.value);
            estado.empresas = this.checked ? [...new Set([...estado.empresas, id])] : estado.empresas.filter((e) => Number(e) !== id);
            $("#qtd_empresas").text(estado.empresas.length || "");
        });
    },
    preencher(r) {
        estado.pacotes = (r.pacotes || []).map((p) => ({ ...p }));
        estado.disciplinas = (r.disciplinas || []).map((d) => ({ ...d }));
        estado.condicoes = (r.condicoes || []).map((c) => ({ ...c }));
        const liberadas = new Set(opcoes.empresas.map((e) => Number(e.valor)));
        estado.empresas = (r.empresas || []).map((e) => Number(e.empresa)).filter((e) => liberadas.has(e));
        estado.ocultas = (r.empresas || []).filter((e) => !liberadas.has(Number(e.empresa)));
        // Curso novo: já vem com as empresas liberadas marcadas quando é uma só
        if (!r.codigo && !r.empresas && opcoes.empresas.length === 1) estado.empresas = [Number(opcoes.empresas[0].valor)];
        desenharPacotes();
        desenharCondicoes();
        desenharEmpresas();
        aplicarFormato();
        $("#qtd_obs").text(String(r.obs || "").trim() ? "1" : "");
    },
    coletar() {
        const mod = modular();
        return {
            tipo_avaliacao: mod ? $("#tipo_avaliacao").val() : "POR DISCIPLINA",
            pacotes: mod ? estado.pacotes.map((p) => ({ pacote: Number(p.pacote), sub_pacote: Number(p.sub_pacote) || 0 })) : [],
            disciplinas: estado.disciplinas.map((d) => ({
                disciplina: Number(d.disciplina), pacote: mod ? Number(d.pacote) || 0 : 0, sub_pacote: mod ? Number(d.sub_pacote) || 0 : 0,
                media: numero(d.media), frequencia: numero(d.frequencia),
            })),
            condicoes: estado.condicoes.map((c) => ({ tipo_condicao: Number(c.tipo_condicao), tipo_desconto: c.tipo_desconto, valor: numero(c.valor), carencia: Number(c.carencia) || 0, padrao: c.padrao })),
            empresas: estado.empresas,
        };
    },
    validar(d) {
        const p = [];
        const mod = d.formato === "MODULAR";
        if (mod && !d.pacotes.length) p.push({ campo: "#btn_add_pacotes", texto: "Inclua ao menos um pacote (curso modular)" });
        if (!d.disciplinas.length) p.push({ campo: "#btn_add_disciplinas", texto: "Inclua ao menos uma disciplina" });
        estado.disciplinas.forEach((x, i) => {
            const v = d.disciplinas[i];
            if (mod && !v.pacote) p.push({ campo: `#disc_pacote_${i}`, texto: `Escolha o pacote da disciplina ${x.nome_disciplina}` });
            if (!(v.media >= 0 && v.media <= 10)) p.push({ campo: `#disc_media_${i}`, texto: `Média da disciplina ${x.nome_disciplina}: de 0 a 10` });
            if (!(v.frequencia >= 0 && v.frequencia <= 100)) p.push({ campo: `#disc_freq_${i}`, texto: `Frequência da disciplina ${x.nome_disciplina}: de 0 a 100` });
        });
        if (mod) {
            estado.pacotes.forEach((x) => {
                if (!estado.disciplinas.some((y) => chavePacote(y) === chavePacote(x))) p.push({ campo: "#btn_add_disciplinas", texto: `Inclua ao menos uma disciplina no ${Number(x.sub_pacote) ? "sub-pacote" : "pacote"} ${nomePacote(x)}` });
            });
        }
        estado.condicoes.forEach((x, i) => {
            const v = d.condicoes[i];
            if (!(v.valor > 0)) p.push({ campo: `#cond_valor_${i}`, texto: `Desconto da condição ${x.nome_condicao}: informe um valor maior que zero` });
            else if (v.tipo_desconto === "PERCENTUAL" && v.valor > 100) p.push({ campo: `#cond_valor_${i}`, texto: `Desconto da condição ${x.nome_condicao}: o percentual vai até 100` });
        });
        if (p.length) $(".secoes-recolhiveis .collapse").filter((i, el) => p.some((x) => $(el).find(x.campo).length || $(el).closest(".card").find(x.campo).length)).collapse("show");
        return p;
    },
};

/* ---------- prévia na listagem ---------- */

export async function carregarResumoCurso(codigo) {
    const r = await api_requisicao("GET", `/curso/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

export function desenharResumoCurso(c) {
    const requisitos = [c.req_fundamental === "S" ? "Ensino fundamental" : "", c.req_ensinomedio === "S" ? "Ensino médio" : "", c.req_informatica === "S" ? "Informática básica" : ""].filter(Boolean);
    const selos = `${c.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : '<span class="badge badge-success ml-1">Ativo</span>'} <span class="badge ${c.formato === "MODULAR" ? "badge-info" : "badge-light border"}">${c.formato === "MODULAR" ? "Modular" : "Regular"}</span>`;
    const titulo = `${esc(c.descricao)} ${selos}`;
    const subtitulo = `${esc(c.sigla)}${c.nome_categoria ? ` · ${esc(c.nome_categoria)}` : ""} · Cód. ${esc(c.codigo)}`;
    const grupos = {};
    (c.disciplinas || []).forEach((d) => {
        const chave = c.formato === "MODULAR" ? (Number(d.sub_pacote) ? `${d.nome_pacote} > ${d.nome_sub_pacote}` : d.nome_pacote) : "";
        (grupos[chave] = grupos[chave] || []).push(d);
    });
    const disciplinas = Object.keys(grupos).length
        ? Object.entries(grupos).map(([g, lista]) => `${g ? `<div class="grid-subtitulo mt-1"><i class="fas fa-layer-group mr-1"></i>${esc(g)}</div>` : ""}
            <ul class="mb-1 pl-3">${lista.map((d) => `<li>${esc(d.nome_disciplina)} <small class="text-muted">${horasMinutos(d.carga_minutos)} · média ${br(d.media, 1)} · ${br(d.frequencia, 0)}%</small></li>`).join("")}</ul>`).join("")
        : '<p class="text-muted mb-0">Nenhuma disciplina.</p>';
    const condicoes = (c.condicoes || []).length
        ? (c.condicoes || []).map((x) => linha(`${esc(x.nome_condicao)}${x.padrao === "S" ? ' <span class="badge badge-primary">padrão</span>' : ""}`,
            x.tipo_desconto === "PERCENTUAL" ? `${br(x.valor)}%` : Number(x.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }))).join("")
        : '<p class="text-muted mb-0">Nenhuma condição de parcelamento.</p>';
    const turmas = (c.turmas || []).length
        ? (c.turmas || []).map((t) => `<div class="mb-1"><div>${esc(t.descricao)}</div><div class="grid-subtitulo">${t.inicio ? dataBr(t.inicio) : "—"}${t.termino ? ` a ${dataBr(t.termino)}` : ""}${Number(t.capacidade) ? ` · ${t.capacidade} vagas` : ""}</div></div>`).join("")
        : '<p class="text-muted mb-0">Nenhuma turma usa este curso.</p>';
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Carga horária</small><strong>${horasMinutos(c.carga_minutos)}</strong><small>${(c.disciplinas || []).length} disciplina(s)</small></div>
            <div class="pd-indicador"><small>Pacotes</small><strong>${Number(c.qtd_pacotes) || 0}</strong><small>${c.formato === "MODULAR" ? "&nbsp;" : "curso regular"}</small></div>
            <div class="pd-indicador"><small>Turmas</small><strong>${Number(c.qtd_turmas) || 0}</strong><small>&nbsp;</small></div>
        </div>
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Avaliação", c.tipo_avaliacao === "POR PACOTE" ? "Por pacote" : "Por disciplina")}
            ${linha("Idade mínima", `${Number(c.idade_minima) || 0} anos`)}
            ${linha("Aulas para matrícula", Number(c.aulas_matricula) ? String(c.aulas_matricula) : "")}
            ${linha("Requisitos", esc(requisitos.join(", ")))}
            ${linha("Relatório padrão", esc(c.nome_relatorio || ""))}
            ${linha("Empresas", esc((c.empresas || []).map((e) => e.nome_empresa).join(", ")))}
        </section>
        <section class="pd-secao"><h3>Disciplinas</h3>${disciplinas}</section>
        <section class="pd-secao"><h3>Desconto de pontualidade</h3>${condicoes}</section>
        <section class="pd-secao"><h3>Turmas mais recentes</h3>${turmas}</section>`;
    return { titulo, subtitulo, corpo };
}
