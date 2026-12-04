import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { comConfirmacaoDeSaldo, avisarErro } from "./acoes.js";

/*
 * Receber pelo código de barras (como o "Bipar requisição" do SAX desktop, TransferenciaEntreSetores.pas): o leitor
 * manda o número da transferência da requisição impressa + Enter; a API (POST /transferencia_setores/bipar) efetua com
 * as mesmas regras do botão Efetuar (053.06 e 053.11; 053.07 e a confirmação de saldo) e grava quem recebeu (o usuário
 * logado) e a data e hora da transferência. Sem a pergunta "Deseja efetuar": o bip é a confirmação. O resultado fica
 * na linha de status (verde ou vermelho) e o campo volta a receber o próximo bip.
 */
export function ligarBipar({ aoEfetuar } = {}) {
    const $campo = $("#campo_bipar");
    const $status = $("#bipar_status");
    if (!$campo.length) return;
    let ocupado = false;

    const status = (html, ok) => $status.removeClass("text-success text-danger text-muted").addClass(ok === null ? "text-muted" : ok ? "text-success" : "text-danger").html(html);
    const voltar = () => { ocupado = false; $campo.prop("disabled", false).val("").trigger("focus"); };

    // Só números (o leitor pode mandar espaço ou outro caractere antes do Enter)
    $campo.on("input", () => $campo.val(String($campo.val()).replace(/\D/g, "").slice(0, 10)));

    $campo.on("keydown", async (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const codigo = String($campo.val()).replace(/\D/g, "");
        if (!codigo || ocupado) return;

        const aviso = avisoPermissao("efetuar");
        if (aviso) {
            await Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" });
            voltar();
            return;
        }

        ocupado = true;
        $campo.prop("disabled", true);
        status(`<i class="fas fa-spinner fa-spin mr-1"></i>Efetuando a transferência ${escapar(codigo)}…`, null);
        try {
            const res = await comConfirmacaoDeSaldo("POST", "/transferencia_setores/bipar", { codigo });
            if (!res) {
                status(`<i class="fas fa-times-circle mr-1"></i>Nº ${escapar(codigo)} não efetuada: saldo da origem não confirmado.`, false);
                return;
            }
            if (!res.ok) {
                status(`<i class="fas fa-times-circle mr-1"></i>Nº ${escapar(codigo)}: ${escapar(res.mensagem || "não foi possível efetuar")}`, false);
                await avisarErro(res, `Não foi possível receber a transferência ${codigo}`);
                return;
            }
            const d = res.dados || {};
            const avisos = (d.avisos || []).length ? ` <span class="text-muted">(${escapar(d.avisos.length)} aviso${d.avisos.length > 1 ? "s" : ""})</span>` : "";
            status(`<i class="fas fa-check-circle mr-1"></i>Nº ${escapar(d.codigo || codigo)} recebida: ${escapar(d.origem_nome || "")} → ${escapar(d.destino_nome || "")}${avisos}`, true);
            if (aoEfetuar) aoEfetuar(d.codigo || codigo);
        } finally {
            voltar();
        }
    });
}
