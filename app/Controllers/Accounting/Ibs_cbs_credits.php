<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Créditos de CBS/IBS: o imposto destacado no XML das compras, comparado
 * com o crédito que a Receita (CBS) e o Comitê Gestor (IBS) informam. Dados e regras na API /credito_ibscbs.
 *
 * Permissão 1052: .01 Consultar, .02 Buscar na Receita, .03 Importar arquivo, .04 Marcar sem direito a crédito,
 * .05 Relatórios, .06 Configurar credencial da Receita.
 */
class Ibs_cbs_credits extends BaseController
{
    protected $curl;

    private const TELA = 'accounting/ibs_cbs_credits';
    private const CONSULTAR = '1052.01';
    private const RELATORIOS = '1052.05';
    private const CONFIGURAR = '1052.06';
    private const FILTROS = ['tributo', 'empresa', 'situacao', 'de', 'ate', 'texto', 'avancado'];
    private const ORDENACOES = ['emissao', 'entrada', 'documento', 'emitente', 'emitente_doc', 'valor', 'destacado', 'presumido', 'esperado', 'sem_direito', 'estorno', 'apurado', 'apropriado', 'a_apropriar', 'saldo', 'utilizado', 'situacao', 'periodo', 'empresa', 'chave'];
    private const SITUACOES = [
        '' => 'Todas', 'DIVERGENTES' => 'Com divergência', 'CONFERE' => 'Confere', 'AGUARDANDO_FORNECEDOR' => 'Aguardando o fornecedor', 'A_APROPRIAR' => 'A apropriar', 'VALOR_DIFERENTE' => 'Valor diferente',
        'FALTA_NA_RECEITA' => 'Falta na Receita', 'FALTA_NO_SAX' => 'Nota não lançada no Maestria ERP', 'NAO_CONSULTADO' => 'Ainda não consultado', 'SEM_XML' => 'Sem XML', 'SEM_CREDITO' => 'Sem crédito', 'CANCELADO' => 'Nota cancelada',
    ];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::CONSULTAR && has_permission(self::CONSULTAR)) {
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    private function tela(string $view, string $titulo, string $js, array $extras = [])
    {
        return view(self::TELA . '/' . $view, $extras + [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/' . self::TELA . '/' . $js],
        ]);
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::CONSULTAR)) {
            return $negado;
        }
        return $this->tela('index', 'Créditos de CBS/IBS', 'index.js', [
            'situacoes' => self::SITUACOES,
            'styles' => [
                '/plugins/toastr/toastr.min.css', '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js', '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/toastr/toastr.min.js',
            ],
        ]);
    }

    /** Credencial da Receita por raiz de CNPJ, ambiente e busca diária. */
    public function configuracao()
    {
        if ($negado = $this->semPermissao(self::CONFIGURAR)) {
            return $negado;
        }
        $base = (string) $this->request->getGet('base');
        // Validar integração: o botão aparece para todos; só o supervisor (ou acesso restrito) roda — a API confere de novo.
        // Na Produção, a validação é só de leitura e só pelo Acesso restrito (equipe da MaestriaTech)
        $acesso = acesso_usuario();
        return $this->tela('configuracao', 'Credencial da Receita', 'configuracao.js', [
            'base' => preg_match('/^\d{8}$/', $base) ? $base : '',
            'supervisor' => eh_supervisor($acesso['supervisor'] ?? 'N') || !empty($acesso['restrito']),
            'restrito' => !empty($acesso['restrito']),
        ]);
    }

    /** GET accounting/ibs_cbs_credits/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'emissao';
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'credito_ibscbs', [
            'http_errors' => false, 'timeout' => 300,
            'query' => array_merge($filtros, ['colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos créditos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $tributo = $dados->tributo === 'IBS' ? 'IBS' : 'CBS';
        $arquivo = 'creditos-' . strtolower($tributo) . '-' . date('Ymd-Hi');
        $titulo = 'Créditos de ' . $tributo;
        $partes = [];
        if ($g('descricao_filtros') !== '') $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes) ?: $tributo;
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $valor = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.');
        $documento = fn($r) => trim($r->modelo_rotulo . ' ' . $r->numero . ($r->serie !== '' ? '/' . $r->serie : ''));
        $fisco = fn($campo) => fn($r) => $r->$campo === null ? '' : (float) $r->$campo;

        if ($formato === 'pdf') {
            $cores = ['CONFERE' => '#2e7d32', 'AGUARDANDO_FORNECEDOR' => '#b26a00', 'VALOR_DIFERENTE' => '#c62828', 'FALTA_NA_RECEITA' => '#c62828', 'FALTA_NO_SAX' => '#c62828'];
            $linhas = array_map(fn($r) => [
                $data($r->emissao), ['texto' => $r->emitente ?: $r->emitente_doc, 'sub' => trim($documento($r) . ' · ' . $r->emitente_doc, ' ·')], $r->nota || $r->valor ? $valor($r->valor) : '—', $r->origem_xml === 'SEM_XML' ? '—' : $valor($r->destacado), $r->situacao === 'SEM_XML' ? '—' : $valor($r->esperado),
                $valor($r->apropriado), $valor($r->a_apropriar), ['texto' => (string) $r->situacao_rotulo, 'cor' => $cores[$r->situacao] ?? '#555555'],
            ], $dados->data);
            $t = $dados->totais;
            $resumo = ' · Destacado: R$ ' . $valor($t->destacado) . ' · Esperado: R$ ' . $valor($t->esperado) . ' · Apropriado: R$ ' . $valor($t->apropriado) . ' · A apropriar: R$ ' . $valor($t->a_apropriar);
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Fornecedor', 'largura' => '30%'], ['titulo' => 'Valor da nota', 'largura' => '11%', 'classe' => 'num direita'], ['titulo' => 'No XML', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Esperado', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Apropriado', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'A apropriar', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Situação', 'largura' => '15%'],
            ], $linhas, $descricao . $resumo, 'landscape');
        }

        $linhas = $exportacao->linhasDasColunas('creditos_ibscbs', $colunas !== '' ? explode(',', $colunas) : ['emissao', 'documento', 'emitente', 'valor', 'destacado', 'esperado', 'apropriado', 'a_apropriar', 'situacao'], $dados->data, $colunasTexto, [
            'documento' => fn($c) => [['Tipo', fn($r) => (string) $r->modelo_rotulo, false], ['Número', fn($r) => (string) $r->numero, true], ['Série', fn($r) => (string) $r->serie, true]],
            'emitente' => fn($c) => [['Fornecedor', fn($r) => (string) $r->emitente, false], ['CNPJ/CPF', fn($r) => (string) $r->emitente_doc, true]],
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_rotulo, false]],
            'moeda_fisco' => fn($c) => [[$c->rotulo, $fisco($c->dado), false]],
            'periodo' => fn($c) => [[$c->rotulo, fn($r) => $r->periodo ? substr($r->periodo, 5, 2) . '/' . substr($r->periodo, 0, 4) : '', true]],
            'chave' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->chave, true]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível ler as colunas da tela agora. Volte e tente novamente.');
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
    }
}
