// Números no formato brasileiro nos campos de texto (1.234,56)

export function lerNumero(texto) {
    const valor = String(texto ?? "").trim();
    if (!valor) return 0;
    const n = Number(valor.includes(",") ? valor.replace(/\./g, "").replace(",", ".") : valor);
    return Number.isFinite(n) ? n : NaN;
}

export function formatarNumero(valor, casas = 2, minimo = casas) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return "";
    return n.toLocaleString("pt-BR", { minimumFractionDigits: Math.min(minimo, casas), maximumFractionDigits: casas });
}

/** Ao sair do campo, mostra o número formatado (ou marca inválido). */
export function ligarCamposNumero($raiz) {
    $raiz.on("blur", ".campo-numero", function () {
        const casas = Number($(this).data("casas") ?? 2);
        const n = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(n) || n < 0);
        if (!Number.isNaN(n) && $(this).val().trim() !== "") $(this).val(formatarNumero(n, casas, 0));
    });
}
