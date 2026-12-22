<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;

/**
 * Pedagogia > Parâmetros gerais (desktop: TFRM_CadastroParametroPedagogico): atalho do menu para Empresas > Parâmetros da
 * empresa, aba Regras das telas, já filtrada no assunto Pedagógico. Os parâmetros são por empresa: abre a do login, se
 * liberada ao usuário, ou a primeira liberada (GET /empresa/ só devolve as liberadas); a tela leva às outras.
 */
class Parametros extends BaseController
{
    private const PERMISSAO = '315.01';

    public function index()
    {
        helper(['url', 'Curl']);
        if ($negado = sem_permissao(self::PERMISSAO, 'modulos')) {
            return $negado;
        }
        $curl = \Config\Services::curlrequest(curl_opts());
        $ler = static function (string $rota, array $query = []) use ($curl) {
            try {
                $r = $curl->request('GET', $rota, ['http_errors' => false, 'timeout' => 30, 'query' => $query]);
                return $r->getStatusCode() === 200 ? json_decode((string) $r->getBody(), true) : null;
            } catch (\Throwable $e) {
                log_message('error', 'Pedagogia > Parâmetros gerais: {erro}', ['erro' => $e->getMessage()]);
                return null;
            }
        };

        $empresas = $ler('empresa/', ['situacao' => 'A']);
        $empresas = $empresas['data'] ?? $empresas ?? [];
        $codigos = array_values(array_filter(array_map(static fn ($e) => (int) ($e['codigo'] ?? 0), is_array($empresas) ? $empresas : [])));
        if (!$codigos) {
            return redirect()->to(base_url('param/companies'));
        }
        $login = count($codigos) > 1 ? (int) ($ler('parametros_sistema/empresa/' . $codigos[0])['filial_login'] ?? 0) : 0;
        $empresa = in_array($login, $codigos, true) ? $login : $codigos[0];
        return redirect()->to(base_url('param/companies/parameters/' . $empresa) . '?assunto=pedagogico');
    }
}
