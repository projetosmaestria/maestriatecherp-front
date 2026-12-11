<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Parâmetros da API (SAX desktop: uFrmConsultaParametroAPISAX.pas e uFrmParametrosAPISAX.pas).
 * Tokens de acesso à API Maestria ERP. Dois tipos: de aplicação (o Maestria ERP, o aplicativo e a fila; quem chama também faz login
 * de usuário) e de integração (ligado a um usuário de integração: o que o token pode fazer são as permissões e as
 * filiais desse usuário, em Cadastros > Colaboradores). A listagem e o formulário são feitos pelo JS na API
 * (/parametros_api), que confere as permissões de novo; aqui ficam as páginas e a exportação.
 *
 * Permissão 470 (API Maestria ERP): .01 Acessar, .02 Novo, .03 Alterar, .04 Excluir, .05 Ver / gerar novo token.
 */
class Api_parameters extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = ['acessar' => '470.01', 'novo' => '470.02', 'alterar' => '470.03', 'excluir' => '470.04', 'token' => '470.05'];
    private const TELA = 'param/api_parameters';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'tipo', 'ativo', 'validade', 'ultimo_uso', 'direto_ate', 'limite_minuto'];
    private const TIPOS = ['APLICACAO' => 'Aplicação', 'INTEGRACAO' => 'Integração'];

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Parâmetros da API',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Redireciona com o aviso quando falta a permissão da função; null quando pode. */
    private function semPermissao(string $funcao = 'acessar')
    {
        $codigo = self::PERMISSAO[$funcao];
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        $volta = $funcao === 'acessar' || !has_permission(self::PERMISSAO['acessar']) ? base_url('modulos') : base_url(self::TELA);
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : $volta);
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/param/api_parameters/index.js';
        return $this->tela('param/api_parameters/index');
    }

    public function create()
    {
        return $this->semPermissao('novo') ?? $this->formulario();
    }

    public function edit($id)
    {
        return $this->semPermissao('alterar') ?? $this->formulario((int) $id);
    }

    public function view($id)
    {
        return $this->semPermissao() ?? $this->formulario((int) $id);
    }

    /**
     * Exporta os parâmetros com a busca, os filtros, o filtro avançado e a ordem da grid. Nunca leva o token (só o
     * começo mascarado, como a grid).
     * GET param/api_parameters/exportar/{csv|xlsx|pdf}?texto=&ativo=&tipo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter([
            'texto' => $g('texto'), 'ativo' => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'tipo' => isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : '', 'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'parametros_api/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos parâmetros da API agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'parametros-api-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['ativo'])) $partes[] = $filtros['ativo'] === 'S' ? 'Só ativos' : 'Só inativos';
        if (isset($filtros['tipo'])) $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $dataHora = fn($v) => $v ? date('d/m/Y H:i', strtotime((string) $v)) : '';
        $tipo = fn($r) => self::TIPOS[$r->tipo] ?? $r->tipo;
        $usuario = fn($r) => $r->colaborador_id ? $r->colaborador_id . ' - ' . $r->colaborador_nome : '';
        $uso = fn($r) => $r->ultimo_uso ? $dataHora($r->ultimo_uso) . ($r->ultima_forma === 'DIRETO' ? ' (token direto)' : '') : 'Sem uso';

        if ($formato === 'pdf') {
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '24%'], ['titulo' => 'Tipo', 'largura' => '10%'],
                ['titulo' => 'Usuário de integração', 'largura' => '18%'], ['titulo' => 'Situação', 'largura' => '8%'], ['titulo' => 'Validade', 'largura' => '10%'],
                ['titulo' => 'Último uso', 'largura' => '24%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->id, (string) $r->descricao, $tipo($r), $usuario($r), $r->ativo === 'S' ? 'Ativo' : 'Inativo', $data($r->validade), $uso($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Parâmetros da API', $colunasPdf, $linhas, $descricao);
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('parametros_api', explode(',', $colunas), $dados->data, $colunasTexto, [
                'descricao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, true], ['Usuário de integração', $usuario, true]],
                'tipo_token' => fn($c) => [[$c->rotulo, $tipo, false]],
                'mascarado' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->mascarado, true]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => $r->ativo === 'S' ? 'Ativo' : 'Inativo', false]],
                'validade' => fn($c) => [[$c->rotulo, fn($r) => $data($r->validade), false]],
                'uso' => fn($c) => [[$c->rotulo, fn($r) => $dataHora($r->ultimo_uso), false], ['Forma do último uso', fn($r) => $r->ultima_forma === 'DIRETO' ? 'Token direto' : ($r->ultima_forma === 'JWT' ? 'Acesso de 1 hora (JWT)' : ''), false]],
                'fila' => fn($c) => [[$c->rotulo, fn($r) => $r->fila_integracao ? ($r->fila_ativa === 'S' ? 'Fila ativa' : 'Fila parada') : '', false]],
                'codigo' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->id, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Parâmetros da API', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Descrição', 'Tipo', 'Usuário de integração', 'Token', 'Situação', 'Validade', 'Último uso', 'Forma do último uso']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->descricao, $tipo($r), $usuario($r), (string) $r->mascarado, $r->ativo === 'S' ? 'Ativo' : 'Inativo',
                $data($r->validade), $dataHora($r->ultimo_uso), $r->ultima_forma === 'DIRETO' ? 'Token direto' : ($r->ultima_forma === 'JWT' ? 'Acesso de 1 hora (JWT)' : '')];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Parâmetros da API', $linhas, $descricao, ['B', 'D', 'E'], 'C2');
    }

    private function formulario(?int $id = null)
    {
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        $this->scripts_m[] = '/dist/js/param/api_parameters/form.js';
        return $this->tela('param/api_parameters/form');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
