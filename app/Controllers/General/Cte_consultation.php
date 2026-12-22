<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Consulta CTE (TFRM_ConsultaCTE do desktop): os CT-e emitidos com os filtros do
 * desktop, a prévia com as abas (transmissão, partes, serviços, documentos, carga, eventos e parcelas), o XML, a carta
 * de correção e a exclusão do CT-e não transmitido/rejeitado. Os dados e as regras ficam na API /consulta_cte.
 * Com a empresa habilitada para CT-e no SysNF: transmitir, consultar na SEFAZ, DACTE, cancelar e carta de
 * correção; para todo CT-e autorizado, enviar por e-mail e recuperar o XML (chamadas da tela à API).
 *
 * Permissões (033 - Faturamento - Consultas): 033.01 para a tela e o XML; 033.04 + 033.09 para excluir; 033.20 para
 * transmitir, consultar na SEFAZ, enviar carta de correção e e-mail e recuperar o XML; 033.03 para cancelar; 033.02 para o DACTE e o PDF da carta.
 * Cadastro do CT-e rodoviário, com complemento, substituição, subcontratação e redespacho (1065 - Cadastro de CT-e): 1065.01 para incluir (também em lote, a partir das notas) e 1065.02 para alterar; visualizar segue a 033.01.
 * Operações em lote com os CT-e marcados (471 - Transmissão de NF em Lote): 471.01 para abrir, 471.02 para transmitir e 471.03 para a relação de divergências.
 */
class Cte_consultation extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '033.01';
    private const PERMISSAO_INCLUIR = '1065.01';
    private const PERMISSAO_ALTERAR = '1065.02';
    private const TELA = 'general/cte_consultation';
    private const ORDENACOES = ['codigo', 'numero', 'emissao', 'saida', 'empresa', 'tomador', 'remetente', 'destinatario', 'situacao', 'total_prestacao', 'total_carga'];
    private const FILTROS = ['texto', 'empresa', 'de', 'ate', 'transacao', 'serie', 'cancelamento', 'situacoes', 'sem_periodo'];

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Consulta CT-e',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] = '/dist/js/general/cte_consultation/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/cte_consultation/index', $this->context);
    }

    /** Novo CT-e (SAX desktop: VENDAS/form_cadastro/u_cadastroCTE.pas). A API confere as permissões de novo ao gravar. */
    public function create()
    {
        return sem_permissao(self::PERMISSAO_INCLUIR, self::TELA) ?? $this->formulario('create', 'Novo CT-e');
    }

    /** Alterar CT-e não transmitido ou rejeitado (nos demais a tela mostra o motivo e abre a visualização). */
    public function edit($id)
    {
        $this->context['id'] = (int) $id;
        return sem_permissao(self::PERMISSAO_ALTERAR, self::TELA) ?? $this->formulario('edit', 'Alterar CT-e');
    }

    public function view($id)
    {
        $this->context['id'] = (int) $id;
        return sem_permissao(self::PERMISSAO, self::TELA) ?? $this->formulario('view', 'Visualizar CT-e');
    }

    /** Gerar vários CT-e das notas de saída (não existe no desktop). A API confere a permissão de novo ao gerar. */
    public function lote_notas()
    {
        if ($negado = sem_permissao(self::PERMISSAO_INCLUIR, self::TELA)) {
            return $negado;
        }
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = ['/dist/js/general/cte_consultation/lote_notas/principal.js'];
        $this->context['pagetitle'] = 'Gerar CT-e das notas';
        return view('general/cte_consultation/lote_notas', $this->context);
    }

    private function formulario(string $metodo, string $titulo)
    {
        // Cidades com busca (select2)
        $this->context['styles'] = array_merge($this->styles, ['/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css']);
        $this->context['scripts'] = array_merge($this->scripts, ['/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js']);
        $this->context['scripts_m'] = ['/dist/js/general/cte_consultation/' . $metodo . '.js'];
        $this->context['method'] = $metodo;
        $this->context['pagetitle'] = $titulo;
        return view('general/cte_consultation/form', $this->context);
    }

    /** XML do CT-e (?tipo=carta: o da carta de correção; ?tipo=cancelamento: o do cancelamento). GET general/cte_consultation/xml/{id} */
    public function xml($id)
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $tipo = (string) $this->request->getGet('tipo');
        $query = in_array($tipo, ['carta', 'cancelamento'], true) ? ['tipo' => $tipo] : [];
        $resposta = $this->curl->request('GET', 'consulta_cte/' . (int) $id . '/xml', ['http_errors' => false, 'query' => $query, 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502)
                ->setContentType('text/plain; charset=utf-8')->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível baixar o XML agora.')));
        }
        preg_match('/filename="([\w.-]+)"/', $resposta->getHeaderLine('Content-Disposition'), $nome);
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . ($nome[1] ?? 'cte.xml') . '"')->setBody($resposta->getBody());
    }

    /** DACTE em PDF (gerado pelo SysNF), aberto no navegador. GET general/cte_consultation/dacte/{id} */
    public function dacte($id)
    {
        return $this->pdfDaApi((int) $id, 'dacte', 'dacte.pdf', 'Não foi possível gerar o DACTE agora.');
    }

    /** Carta de correção mais recente em PDF. GET general/cte_consultation/carta/{id} */
    public function carta($id)
    {
        return $this->pdfDaApi((int) $id, 'carta_correcao/pdf', 'carta-correcao.pdf', 'Não foi possível gerar a carta de correção agora.');
    }

    /** Relação de divergências dos CT-e marcados (o que impede transmitir cada um), em PDF. GET general/cte_consultation/divergencias?ids=1,2 */
    public function divergencias()
    {
        foreach ([self::PERMISSAO, '471.01', '471.03'] as $permissao) {
            if ($negado = sem_permissao($permissao)) {
                return $negado;
            }
        }
        $ids = preg_replace('/[^\d,]/', '', (string) $this->request->getGet('ids'));
        $resposta = $this->curl->request('GET', 'consulta_cte/lote/divergencias', ['http_errors' => false, 'query' => ['ids' => $ids], 'timeout' => 120]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setContentType('text/plain; charset=utf-8')->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível gerar a relação de divergências agora.')));
        }
        $colunas = [['titulo' => 'CT-e', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Emitente', 'largura' => '20%'], ['titulo' => 'Tomador', 'largura' => '20%'],
            ['titulo' => 'Situação', 'largura' => '12%'], ['titulo' => 'O que acertar', 'largura' => '38%']];
        $linhas = array_map(fn($r) => [$r->numero ? trim(($r->serie !== '' ? $r->serie . '-' : '') . $r->numero) : 'cód. ' . $r->id, (string) ($r->emitente ?? ''), (string) ($r->tomador ?? ''),
            (string) ($r->situacao_nome ?? ''), implode(" ", (array) $r->pendencias)], $dados->itens);
        $descricao = $dados->conferidos . ' CT-e conferidos · ' . count($linhas) . ' com divergência' . ($dados->ja_transmitidos ? ' · ' . $dados->ja_transmitidos . ' já autorizados, denegados ou cancelados' : '');
        return (new Exportacao($this->curl))->pdf('divergencias-cte-' . date('Ymd-Hi'), 'Divergências dos CT-e', $colunas, $linhas, $descricao, 'landscape');
    }

    /** PDF gerado pela API para o CT-e, aberto no navegador; o erro sai em texto. */
    private function pdfDaApi(int $id, string $recurso, string $nomePadrao, string $falha)
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'consulta_cte/' . $id . '/' . $recurso, ['http_errors' => false, 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 409, 422], true) ? $resposta->getStatusCode() : 502)
                ->setContentType('text/plain; charset=utf-8')->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? $falha)));
        }
        preg_match('/filename="([\w.-]+)"/', $resposta->getHeaderLine('Content-Disposition'), $nome);
        return $this->response->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . ($nome[1] ?? $nomePadrao) . '"')->setBody($resposta->getBody());
    }

    /** Exporta a lista com os filtros da tela. GET general/cte_consultation/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($this->request->getGet($campo) !== null) {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'consulta_cte/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'consulta-cte-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $percurso = fn($r) => trim(($r->municipio_inicio_nome ? $r->municipio_inicio_nome . '/' : '') . $r->uf_inicio . ' → ' . ($r->municipio_fim_nome ? $r->municipio_fim_nome . '/' : '') . $r->uf_fim);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Número', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Tomador', 'largura' => '24%'],
                ['titulo' => 'Remetente', 'largura' => '18%'], ['titulo' => 'Percurso', 'largura' => '18%'], ['titulo' => 'Situação', 'largura' => '12%'], ['titulo' => 'Prestação', 'largura' => '12%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [trim(($r->serie ? $r->serie . '-' : '') . $r->numero), $data($r->emissao), (string) $r->tomador_nome, (string) $r->remetente_nome,
                $percurso($r), $r->situacao_nome . ($r->cancelada && $r->situacao !== 'C' ? ' (cancelado)' : ''), $moeda($r->total_prestacao)], array_slice($dados->data, 0, 5000));
            return $exportacao->pdf($arquivo, 'Consulta CT-e', $colunas, $linhas, $descricao . ' · ' . number_format((int) $dados->total, 0, ',', '.') . ' CT-e', 'landscape');
        }
        $linhas = [['Código', 'Empresa', 'Série', 'Número', 'Emissão', 'Saída', 'CFOP', 'Transação', 'Situação', 'Cancelado', 'Tipo', 'Modal', 'Serviço', 'Tomador (papel)',
            'Tomador', 'Remetente', 'Destinatário', 'Origem', 'Destino', 'Total da prestação', 'Total da carga', 'A receber', 'Chave', 'Último retorno da SEFAZ']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (int) $r->empresa, (string) $r->serie, (int) $r->numero, $data($r->emissao), $data($r->saida), (string) $r->cfop, (string) $r->transacao,
                (string) $r->situacao_nome, $r->cancelada ? 'Sim' : 'Não', (string) $r->tipo_nome, (string) $r->modal_nome, (string) $r->servico_nome, (string) $r->tomador_papel_nome,
                (string) $r->tomador_nome, (string) $r->remetente_nome, (string) $r->destinatario_nome, trim($r->municipio_inicio_nome . '/' . $r->uf_inicio, '/'),
                trim($r->municipio_fim_nome . '/' . $r->uf_fim, '/'), (float) $r->total_prestacao, (float) $r->total_carga, (float) $r->total_receber, (string) $r->chave, (string) $r->ultimo_motivo];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'CT-e', $linhas, $descricao, [23], 'E2');
    }
}
