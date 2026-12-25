<?php

namespace App\Libraries;

/**
 * Arquivos gerados em segundo plano (relatórios avisados pelo sino de notificações).
 *
 * Ficam em writable/uploads/<prefixo da empresa>/relatorios/ — fora da pasta pública, com nome aleatório
 * de 32 caracteres — e só saem pelo download de Notificacoes::baixar(), que confere na API se a
 * notificação é do usuário logado. São apagados 2 dias depois de gerados (limparVencidos(), chamado
 * pelo sino no máximo uma vez por hora e pelo comando `php spark relatorios:limpar`, para o cron).
 */
class ArquivosGerados
{
    public const HORAS_VALIDADE = 48;
    private const EXTENSOES = ['pdf', 'xlsx', 'csv', 'zip'];

    public static function pasta(): string
    {
        $pasta = WRITEPATH . 'uploads/' . empresa_pasta() . 'relatorios/';
        if (!is_dir($pasta)) {
            mkdir($pasta, 0775, true);
        }
        return $pasta;
    }

    /** Nome novo e imprevisível para o arquivo (ex.: 9f1c...e2.pdf). */
    public static function novoNome(string $extensao): string
    {
        return bin2hex(random_bytes(16)) . '.' . $extensao;
    }

    /** Caminho de um arquivo da empresa logada; null se o nome não for de um arquivo gerado ou não existir. */
    public static function caminho(string $nome): ?string
    {
        if (!preg_match('/^[a-f0-9]{32}\.(' . implode('|', self::EXTENSOES) . ')$/', $nome)) {
            return null;
        }
        $caminho = self::pasta() . $nome;
        return is_file($caminho) ? $caminho : null;
    }

    /**
     * Apaga os arquivos gerados há mais de 2 dias, de todas as empresas. Com $seNecessario, roda no máximo
     * uma vez por hora (marca em writable/cache). Devolve quantos arquivos foram apagados.
     */
    public static function limparVencidos(bool $seNecessario = false): int
    {
        $marca = WRITEPATH . 'cache/limpeza_relatorios';
        if ($seNecessario && is_file($marca) && filemtime($marca) > time() - 3600) {
            return 0;
        }
        @touch($marca);

        $limite = time() - self::HORAS_VALIDADE * 3600;
        $pastas = array_merge(glob(WRITEPATH . 'uploads/*/relatorios', GLOB_ONLYDIR) ?: [], is_dir(WRITEPATH . 'uploads/relatorios') ? [WRITEPATH . 'uploads/relatorios'] : []);
        $apagados = 0;
        foreach ($pastas as $pasta) {
            foreach (glob($pasta . '/*') ?: [] as $arquivo) {
                if (is_file($arquivo) && filemtime($arquivo) < $limite && @unlink($arquivo)) {
                    $apagados++;
                }
            }
        }
        return $apagados;
    }
}
