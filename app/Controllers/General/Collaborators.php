<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastros > Colaboradores (cad_vend). Listagem com filtros, colunas, filtro avançado, exportação e prévia;
 * cadastro em página única. As regras (permissões por campo, só supervisor, RH com 1011) valem na API.
 */
class Collaborators extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Funcionários > 003
    private const PERMISSAO_CONSULTAR = '003.01';
    private const PERMISSAO_NOVO = '003.02';
    private const PERMISSAO_ALTERAR = '003.03';
    private const PERMISSAO_EXCLUIR = '003.04';
    private const PERMISSAO_RELATORIOS = '003.05';
    private const AVISO_SUPERVISOR = 'Somente um supervisor tem acesso a esta opção, como no SAX desktop.<br><br><b>Peça a um supervisor</b> para fazer a alteração ou para marcar você como supervisor em Cadastros &gt; Colaboradores.';

    public const TIPOS = ['V' => 'Vendedor', 'F' => 'Funcionário', 'I' => 'Indicação', 'T' => 'Técnico', 'P' => 'Professor'];
    private const ORDENACOES = ['codigo', 'nome', 'apelido', 'tipo', 'cpf', 'telefone', 'cidade', 'acesso', 'ativo', 'rg', 'celular', 'email', 'bairro', 'supervisor', 'comissionado', 'data_cadastro', 'data_ativacao'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Colaboradores',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/collaborators'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/collaborators') === false ? $anterior : base_url('modulos'));
    }

    private function ehSupervisor(): bool
    {
        return acesso_usuario()['supervisor'] === 'S';
    }

    /** Avisos dos itens que dependem de permissão ou de supervisor (vazios quando liberados). */
    private function permissoesTela(): array
    {
        $acesso = acesso_usuario();
        $jaAssumido = !empty(session()->get('user_data')['acessado_por']);
        return [
            'pode_excluir'      => has_permission(self::PERMISSAO_EXCLUIR),
            'supervisor'        => $this->ehSupervisor(),
            'restrito'          => !empty($acesso['restrito']),
            'pode_acessar_como' => ($this->ehSupervisor() || !empty($acesso['restrito'])) && !$jaAssumido,
            'aviso_supervisor'  => $this->ehSupervisor() ? '' : 'data-aviso-supervisor="' . esc(self::AVISO_SUPERVISOR, 'attr') . '"',
            'rh_ver'            => has_permission('1011.01'),
            'rh_alterar'        => has_permission('1011.02'),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/general/collaborators/index.js';
        $this->context['tipos'] = self::TIPOS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/collaborators/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/collaborators/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/collaborators/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/collaborators/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->context['estados'] = get_uf();
        $this->context['tipos'] = self::TIPOS;
        $this->context['permissoes'] = $this->permissoesTela();
        // Usuário MaestriaTech: select com busca por nome ou e-mail
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        return $this->tela('general/collaborators/form');
    }

    /** Permissões de acesso (árvore): como no desktop, só supervisor. */
    public function permissions($id = null) {
        if (!$this->ehSupervisor()) {
            session()->setFlashdata('error_permissao', self::AVISO_SUPERVISOR);
            return redirect()->to(base_url('general/collaborators'));
        }
        $this->styles[] = '/plugins/sweetalert2-theme-bootstrap-4/bootstrap-4.min.css';
        $this->scripts[] = '/plugins/sweetalert2/sweetalert2.all.min.js';
        $this->scripts_m[] = '/dist/js/general/collaborators/permissions.js';
        $this->context['id'] = $id;
        return $this->tela('general/collaborators/permissions');
    }

    /**
     * Exporta os colaboradores com os filtros e a ordem da listagem (sem senhas nem dados de RH).
     * GET general/collaborators/exportar/{csv|xlsx|pdf}?texto=&tipo=&ativo=&bloqueado=&acesso=&supervisor=&grupo_usuario_id=
     *     &departamento_id=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $sn = fn($v) => in_array($v, ['S', 'N'], true) ? $v : '';
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'texto' => $g('texto'),
            'tipo' => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'ativo' => $sn($g('ativo')),
            'bloqueado' => $sn($g('bloqueado')),
            'acesso' => $sn($g('acesso')),
            'supervisor' => $sn($g('supervisor')),
            'grupo_usuario_id' => (string) (int) $g('grupo_usuario_id'),
            'departamento_id' => (string) (int) $g('departamento_id'),
            'avancado' => $g('avancado'),
        ];
        $textos = ['grupo' => $g('grupo_texto'), 'departamento' => $g('departamento_texto'), 'avancado' => $g('avancado_texto')];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $query = array_filter($filtros, fn($v) => $v !== '' && $v !== '0');
        if ($colunas !== '') {
            $query['colunas'] = $colunas;
        }
        $resposta = $this->curl->request('GET', 'colaborador/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => $query + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de colaboradores agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['tipo'] !== '') $partes[] = self::TIPOS[$filtros['tipo']];
        $rotulos = ['ativo' => ['S' => 'Ativos', 'N' => 'Inativos'], 'bloqueado' => ['S' => 'Bloqueados', 'N' => 'Não bloqueados'],
            'acesso' => ['S' => 'Com acesso ao sistema', 'N' => 'Sem acesso ao sistema'], 'supervisor' => ['S' => 'Supervisores', 'N' => 'Não supervisores']];
        foreach ($rotulos as $campo => $mapa) {
            if ($filtros[$campo] !== '') $partes[] = $mapa[$filtros[$campo]];
        }
        if ($filtros['grupo_usuario_id'] !== '0') $partes[] = 'Grupo: ' . ($textos['grupo'] ?: $filtros['grupo_usuario_id']);
        if ($filtros['departamento_id'] !== '0') $partes[] = 'Departamento: ' . ($textos['departamento'] ?: $filtros['departamento_id']);
        if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($textos['avancado'] ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os colaboradores';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'colaboradores-' . date('Ymd-Hi');
        $telefone = function ($t) {
            $d = preg_replace('/\D/', '', (string) $t);
            return strlen($d) >= 10 && !preg_match('/^0+$/', substr($d, 2)) ? trim((string) $t) : '';
        };
        $cidade = fn($c) => trim(implode(' - ', array_filter([trim((string) ($c->cidade ?? '')), trim((string) ($c->estado ?? ''))])));
        $situacao = fn($c) => ($c->ativo ?? 'S') === 'N' ? 'Inativo' : (strtoupper((string) ($c->bloqueado ?? 'N')) === 'S' ? 'Bloqueado' : 'Ativo');
        $acesso = fn($c) => ($c->acesso ?? 'N') === 'S' ? (eh_supervisor($c->supervisor ?? 'N') ? 'Supervisor' : 'Usuário') : 'Sem acesso';

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Colaborador', 'largura' => '30%'],
                ['titulo' => 'Tipo', 'largura' => '10%'],
                ['titulo' => 'CPF / CNPJ', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Contato', 'largura' => '18%'],
                ['titulo' => 'Acesso', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                ['texto' => trim((string) $c->nome), 'sub' => trim((string) $c->apelido) . ($cidade($c) ? ' · ' . $cidade($c) : '')],
                self::TIPOS[$c->tipo] ?? $c->tipo,
                trim((string) $c->cpf),
                ['texto' => $telefone($c->celular) ?: $telefone($c->telefone), 'sub' => trim((string) $c->email)],
                $acesso($c),
                ['texto' => $situacao($c), 'cor' => $situacao($c) === 'Ativo' ? '#28a745' : ($situacao($c) === 'Bloqueado' ? '#6f42c1' : '#6c757d')],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de colaboradores', $cols, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('colaboradores', explode(',', $colunas), $dados->data, $colunasTexto, [
                'colaborador' => fn($c) => [['Nome', fn($r) => trim((string) $r->nome), false], ['Apelido (usuário)', fn($r) => trim((string) $r->apelido), false]],
                'tipo_colab'  => fn($c) => [[$c->rotulo, fn($r) => self::TIPOS[$r->tipo] ?? $r->tipo, false]],
                'telefone'    => fn($c) => [[$c->rotulo, fn($r) => $telefone($r->{$c->dado} ?? ''), true]],
                'cidade'      => fn($c) => [['Cidade', fn($r) => trim((string) $r->cidade), false], ['UF', fn($r) => trim((string) $r->estado), false]],
                'acesso'      => fn($c) => [[$c->rotulo, $acesso, false]],
                'situacao'    => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Colaboradores', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Nome', 'Apelido (usuário)', 'Tipo', 'CPF / CNPJ', 'RG / IE', 'Telefone', 'Celular', 'E-mail', 'Logradouro', 'Número', 'Bairro',
            'Cidade', 'UF', 'CEP', 'Acesso', 'Situação', 'Comissionado', 'Cadastro', 'Ativação']];
        $data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($d, 0, 10))) : '';
        foreach ($dados->data as $c) {
            $linhas[] = [$c->codigo, trim((string) $c->nome), trim((string) $c->apelido), self::TIPOS[$c->tipo] ?? $c->tipo, trim((string) $c->cpf), trim((string) $c->rg),
                $telefone($c->telefone), $telefone($c->celular), trim((string) $c->email), trim((string) $c->endereco), trim((string) $c->numero), trim((string) $c->bairro),
                trim((string) $c->cidade), trim((string) $c->estado), trim((string) $c->cep), $acesso($c), $situacao($c), ($c->comissionado ?? '') === 'S' ? 'Sim' : 'Não',
                $data($c->data_cadastro ?? ''), $data($c->data_ativacao ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Colaboradores', $linhas, $descricao, [5, 6, 7, 8, 15], 'C2');
    }

    /**
     * Relatório das permissões de acesso do colaborador (auditoria): todas as funções liberadas, agrupadas pelo item
     * da árvore de permissões, com o caminho no menu. PDF agrupado por item; XLSX/CSV com uma linha por função.
     * GET general/collaborators/relatorio_permissoes/{id}/{pdf|xlsx|csv} — só supervisor, como a tela de permissões.
     */
    public function relatorioPermissoes($id = null, $formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true) || (int) $id <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!$this->ehSupervisor()) {
            session()->setFlashdata('error_permissao', self::AVISO_SUPERVISOR);
            return redirect()->to(base_url('general/collaborators'));
        }
        $ler = function (string $rota) {
            $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'timeout' => 120]);
            return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
        };
        [$status, $colab] = $ler('colaborador/' . (int) $id);
        if ($status !== 200 || empty($colab->nome)) {
            return $this->response->setStatusCode($status === 404 ? 404 : 502)->setBody($colab->message ?? 'Não foi possível carregar o colaborador agora. Volte e tente novamente.');
        }
        [$statusArvore, $arvore] = $ler('permissoes_arvore/');
        if ($statusArvore !== 200 || !isset($arvore->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar a árvore de permissões agora. Volte e tente novamente.');
        }

        // Funções liberadas ao colaborador (permissoes.OPCOES, na API "operacoes", ex.: "002.01")
        $liberadas = [];
        foreach ((array) ($colab->permissoes ?? []) as $p) {
            $codigo = trim((string) (is_object($p) ? ($p->operacoes ?? $p->opcoes ?? $p->OPCOES ?? '') : $p));
            if ($codigo !== '') $liberadas[$codigo] = true;
        }

        // Catálogo: item (código) → nome, funções e caminhos no menu (o mesmo item aparece em mais de um módulo)
        $itens = [];
        $limpar = fn($nome) => trim(preg_replace('/^\d{3,4}\s*-\s*/', '', trim(str_replace("\t", ' ', (string) $nome))));
        $visitar = function ($nos, string $caminho, int $ordem) use (&$visitar, &$itens, $limpar) {
            foreach ((array) $nos as $no) {
                $nome = $limpar($no->nome ?? '');
                if (!empty($no->funcoes) && !empty($no->opcao)) {
                    $cod = trim((string) $no->opcao);
                    $itens[$cod] ??= ['nome' => $nome, 'caminhos' => [], 'funcoes' => []];
                    $itens[$cod]['caminhos'][$caminho] = $ordem;
                    foreach ($no->funcoes as $f) {
                        $itens[$cod]['funcoes'][trim((string) $f->item_idx)] = trim((string) $f->item);
                    }
                }
                if (!empty($no->children)) $visitar($no->children, $caminho . ' > ' . $nome, $ordem);
            }
        };
        foreach ($arvore->data as $modulo) {
            $visitar($modulo->children ?? [], trim((string) $modulo->nome), (int) $modulo->id);
        }

        // Itens com alguma função liberada (e os códigos liberados que não estão mais no catálogo)
        $grupos = [];
        $noCatalogo = [];
        foreach ($itens as $cod => $item) {
            $funcoes = array_filter($item['funcoes'], fn($f, $idx) => isset($liberadas[$idx]), ARRAY_FILTER_USE_BOTH);
            if (!$funcoes) continue;
            ksort($funcoes, SORT_NATURAL);
            foreach ($funcoes as $idx => $f) $noCatalogo[$idx] = true;
            // Caminhos na ordem dos módulos da tela (abas), depois pelo nome
            $ordens = $item['caminhos'];
            uksort($ordens, fn($x, $y) => [$ordens[$x], $x] <=> [$ordens[$y], $y]);
            $caminhos = array_keys($ordens);
            $grupos[] = ['codigo' => $cod, 'nome' => $item['nome'], 'caminhos' => $caminhos, 'ordem' => reset($ordens), 'funcoes' => $funcoes, 'total' => count($item['funcoes'])];
        }
        usort($grupos, fn($a, $b) => [$a['ordem'], $a['caminhos'][0], (int) $a['codigo']] <=> [$b['ordem'], $b['caminhos'][0], (int) $b['codigo']]);
        $fora = array_values(array_diff(array_keys($liberadas), array_keys($noCatalogo)));
        sort($fora, SORT_NATURAL);
        $totalFuncoes = array_sum(array_map(fn($g) => count($g['funcoes']), $grupos)) + count($fora);

        $supervisor = ($colab->supervisor ?? 'N') === 'S';
        $filtros = implode(' · ', array_filter([
            'Colaborador: ' . (int) $id . ' - ' . $colab->nome . (!empty($colab->apelido) ? ' (' . $colab->apelido . ')' : ''),
            'Supervisor: ' . ($supervisor ? 'sim — tem acesso total, mesmo sem as permissões marcadas' : 'não'),
            isset($colab->acesso) ? 'Acesso ao sistema: ' . ($colab->acesso === 'S' ? 'sim' : 'não') : null,
            ($colab->bloqueado ?? 'N') === 'S' ? 'Bloqueado' : null,
            count($grupos) . ' item(ns) e ' . $totalFuncoes . ' função(ões) liberadas',
            'Permissões gravadas (alterações não salvas na tela não entram)',
        ]));
        $titulo = 'Permissões de acesso — ' . $colab->nome;
        $arquivo = 'permissoes-' . (int) $id . '-' . trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', (string) $colab->nome) ?: 'colaborador')), '-') . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Item', 'largura' => '24%'],
                ['titulo' => 'Onde fica no menu', 'largura' => '30%'],
                ['titulo' => 'Funções liberadas'],
                ['titulo' => 'Liberadas', 'largura' => '8%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($g) => [
                ['texto' => $g['codigo'] . ' - ' . $g['nome'], 'sub' => ''],
                implode('; ', $g['caminhos']),
                implode(' · ', array_map(fn($idx, $f) => substr($idx, strrpos($idx, '.') + 1) . ' ' . $f, array_keys($g['funcoes']), $g['funcoes'])),
                count($g['funcoes']) . ' de ' . $g['total'],
            ], $grupos);
            foreach ($fora as $idx) {
                $linhas[] = [['texto' => $idx, 'sub' => 'não está mais no catálogo de permissões'], '—', 'Código liberado sem item correspondente', '1'];
            }
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape');
        }

        $linhas = [['Código do item', 'Item', 'Onde fica no menu', 'Código da função', 'Função']];
        foreach ($grupos as $g) {
            foreach ($g['funcoes'] as $idx => $f) {
                $linhas[] = [$g['codigo'], $g['nome'], implode('; ', $g['caminhos']), $idx, $f];
            }
        }
        foreach ($fora as $idx) {
            $linhas[] = [substr($idx, 0, strpos($idx, '.') ?: strlen($idx)), '(não está no catálogo)', '', $idx, ''];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Permissões de acesso', $linhas, $filtros, [1, 4], 'B2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
