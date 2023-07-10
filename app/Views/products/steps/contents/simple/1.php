<form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>
  <div id="cat-desc-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="cat-desc-part-trigger">
    <?php if(!isset($produto)): ?>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group has-error">
            <label for="class_fiscal">
              Classificação Fiscal <span class="text-danger font-weight-bold">*</span>
              <!-- <span class="class_fiscal_desc"></span> -->
            </label>
            <div class="input-group">
              <input type="hidden" name="class_fiscal_id" value="<?= (isset($produto)) ? $produto->class_fiscal : '' ?>">
              <input type="search" class="form-control" id="class_fiscal" name="class_fiscal" placeholder="Busque uma classificação fiscal" value="<?= (isset($produto)) ? $produto->class_fiscal : '' ?>" required>
              <div class="input-group-append">
                  <button type="button" class="btn btn-default" onclick="getClassFiscal()">
                      <i class="fa fa-search"></i>
                  </button>
              </div>
            </div>
            <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group has-error">
          <label for="categoria_sax">Categoria <span class="text-danger font-weight-bold">*</span></label>
          <div class="input-group">
            <input type="hidden" name="categoria_sax_id" value="<?= (isset($produto)) ? $produto->categoria_id : '' ?>">
            <input type="search" class="form-control" id="categoria_sax" name="categoria_sax" placeholder="Busque uma categoria" value="<?= (isset($produto)) ? $produto->categoria_id : '' ?>" required>
            <div class="input-group-append">
                <button type="button" class="btn btn-default" onclick="getCategoria()">
                    <i class="fa fa-search"></i>
                </button>
            </div>
          </div>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group has-error">
          <label for="categoria">Grupo <span class="text-danger font-weight-bold">*</span></label>
          <div class="input-group">
            <input type="hidden" name="categoria_id" value="<?= (isset($produto)) ? $produto->grupo_id : '' ?>">
            <input type="search" class="form-control" id="categoria" name="categoria" placeholder="Busque um grupo" value="<?= (isset($produto)) ? $produto->grupo_id : '' ?>" required>
            <div class="input-group-append">
                <button type="button" class="btn btn-default" onclick="getGrupo()">
                    <i class="fa fa-search"></i>
                </button>
            </div>
          </div>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="subcategoria">Subgrupo</label>
          <div class="input-group">
            <input type="hidden" name="subcategoria_id" value="<?= (isset($produto)) ? $produto->subgrupo_id : '' ?>">
            <input type="search" class="form-control" id="subcategoria" name="subcategoria" placeholder="Busque um subgrupo" value="<?= (isset($produto)) ? $produto->subgrupo_id : '' ?>" disabled>
            <div class="input-group-append">
                <button type="button" class="btn btn-default" onclick="getSubgrupo()">
                    <i class="fa fa-search"></i>
                </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <?php endif; ?>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="referencia">Referência <span class="text-danger font-weight-bold">*</span> <i class="fas fa-info-circle" data-toggle="tooltip" data-placement="right" title="Campo para controle do produto no SAX" rel="tooltip"></i></label>
          <input type="text" class="form-control" id="referencia" name="referencia" placeholder="Referência" value="<?= (isset($produto)) ? $produto->outro_codigo : '' ?>" required>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="codigo_ean">Código EAN <span class="text-danger font-weight-bold">*</span></label>
          <input type="text" class="form-control" id="codigo_ean" name="codigo_ean" placeholder="Código EAN" value="<?= (isset($produto)) ? $produto->numero_fabricante : '' ?>" required>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="nome">Nome do produto <span class="text-danger font-weight-bold">*</span></label>
          <input type="text" class="form-control" id="nome" name="nome" placeholder="Nome do produto" value="<?= (isset($produto)) ? $produto->descricao : '' ?>" required>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="nome_curto">Nome curto do produto <small>(Máximo de 60 caracteres)</small></label>
          <input type="text" class="form-control" id="nome_curto" name="nome_curto" placeholder="Nome curto do produto" value="<?= (isset($produto)) ? $produto->descricao_reduzida : '' ?>" maxlength="60">
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="marca">Marca <span class="text-danger font-weight-bold">*</span></label>
          <select id="marca" name="marca" class="form-control" required>
            <option value="">Selecione a marca</option>
            <?php
              foreach(session()->get('user_data')['marcas'] as $marca) {
                echo '<option value="'.$marca->id.'"';
                if(isset($produto)) {
                  if($produto->marca_id == $marca->id) {
                    echo ' selected';
                  }
                }
                echo '>'.$marca->descricao.'</option>';
              }
            ?>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="form-group">
          <label for="fornecedor">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
          <select id="fornecedor" name="fornecedor" class="form-control" required>
            <option value="">Selecione um fornecedor</option>
            <?php
              foreach(session()->get('user_data')['fornecedores'] as $forn) {
                echo '<option value="'.$forn->id.'"';
                if(isset($produto)) {
                  if(@$produto->ultimo_fornecedor_id == $forn->id) {
                    echo ' selected';
                  }
                }
                echo '>'.$forn->razao_social.'</option>';
              }
            ?>
          </select>
          <div class="invalid-feedback">Por favor preencha o campo!</div>
        </div>
      </div>
    </div>
    <div class="row">
      <div class="col-sm-6">
        <div class="form-group">
          <label for="custo">Custo <small>(R$)</small></label>
          <input type="text" class="form-control decimal" id="custo" name="custo" placeholder="0,00" value="<?= (isset($produto)) ? str_replace(".",",",$produto->ultimo_custo) : '' ?>">
        </div>
      </div>
    </div>
    <div class="form-group">
      <label for="descricao">Descrição do produto <span class="text-danger font-weight-bold">*</span> <small>(Mínimo de 200 caracteres)</small></label>
      <textarea id="descricao" name="descricao" class="form-control" rows="4" placeholder="Descrição do produto" minlength="200" required><?= (isset($produto)) ? $produto->descricao_ecommerce : '' ?></textarea>
      <div class="invalid-feedback">Por favor preencha o campo!</div>
    </div>
    
    <button class="btn btn-primary btn-next-form" onclick="saveProduct(1)"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
  </div>
</form>

<div class="modal fade" id="modal-class_fiscal" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Classificações Fiscais</h5>
        <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-class_fiscal" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód. Reduzido</th>
              <th>N.C.M/S.H.</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<div class="modal fade" id="modal-categoria" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Categorias</h5>
        <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-categoria" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód.</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>


<div class="modal fade" id="modal-grupo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Grupos</h5>
        <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-grupo" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód.</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>


<div class="modal fade" id="modal-subgrupo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Subgrupos</h5>
        <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-subgrupo" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Cód.</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>
