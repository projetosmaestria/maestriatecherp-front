<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Base das telas que no SAX desktop ficam em Configurações > Supervisor e em Configurações > Configurações: confere a
 * permissão e abre a página. Os dados são carregados e gravados pelo JS na API, que confere a permissão de novo. Cada
 * tela declara as constantes.
 */
abstract class Supervisor_base extends BaseController
{
    /** Permissão para abrir a tela. */
    protected const PERMISSAO = '';
    protected const TITULO = '';
    /** Pasta da view e do JS: param/<PAGINA>. */
    protected const PAGINA = '';

    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];

    public function index()
    {
        if ($negado = $this->negado(static::PERMISSAO)) {
            return $negado;
        }
        return view('param/' . static::PAGINA . '/index', $this->contexto() + [
            'pagetitle'  => static::TITULO,
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => $this->styles,
            'scripts'    => $this->scripts,
            'scripts_m'  => ['/dist/js/param/' . static::PAGINA . '/index.js'],
        ]);
    }

    /** Volta com o aviso quando falta a permissão, ou null. A tela que abre com mais de uma permissão redefine. */
    protected function negado(string $permissao)
    {
        return sem_permissao($permissao);
    }

    /** Dados próprios da view (ex.: permissões das ações). */
    protected function contexto(): array
    {
        return [];
    }
}
