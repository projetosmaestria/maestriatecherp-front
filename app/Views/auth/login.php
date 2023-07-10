<?= $this->extend('templates/login_template') ?>
<?= $this->section('content') ?>

<div class="login-box">
  <div class="login-logo">
    <a href="<?= base_url() ?>"> Sax Web 3.0</a>
  </div>
  <!-- /.login-logo -->
  <div class="card">
    <div class="card-body login-card-body">

    	<?php if(!empty(session()->getFlashdata('error'))) : ?>
    		<div class="alert alert-danger alert-dismissible"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button><?= session()->getFlashdata('error') ?></div>
    	<?php endif; ?>

	    <form action="<?= base_url('auth/check') ?>" method="post">
	    	<?= csrf_field() ?>

		    	<div class="input-group mb-3">
	          <input type="text" class="form-control <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" name="login" placeholder="Usuário">
	          	<div class="input-group-append">
	            	<div class="input-group-text">
	              		<span class="fas fa-user"></span>
	            	</div>
	          	</div>
	          	<div class="invalid-feedback">
								<?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "login") : '' ?>
							</div>
	        </div>
	        <div class="input-group mb-3">
	          	<input type="password" name="password" class="form-control  <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" placeholder="Senha">
	          	<div class="input-group-append">
	            	<div class="input-group-text">
	              		<span class="fas fa-lock"></span>
	            	</div>
	          	</div>
	          	<div class="invalid-feedback">
								<?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "password") : '' ?>
							</div>
	        </div>

	        <div class="row">

			        <div class="col-8">
			            <div class="icheck-primary">
			              <input type="checkbox" id="remember" name="remember" class="form-check-input" <?php if(old('remember')) : ?> checked <?php endif ?>>
			              <label for="remember">
			                Lembrar-me
			              </label>
			            </div>
			        </div>

	          	<div class="col-4">
	            	<button type="submit" class="btn btn-primary btn-block">Entrar</button>
	          	</div>
	          	<!-- /.col -->

	        </div>
	    </form>

    </div>
    <!-- /.login-card-body -->
  </div>
</div>
<!-- /.login-box -->

<?= $this->endSection() ?>