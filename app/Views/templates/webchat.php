<style>
    /* Container Flutuante do Webchat no Canto Direito Inferior */
    .webchat-floating-wrapper {
        position: fixed;
        bottom: 25px;
        right: 25px;
        width: 380px;
        height: 570px;
        max-height: calc(100vh - 40px);
        max-width: calc(100vw - 40px);
        background: #ffffff;
        border-radius: 16px;
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
        border: 1px solid rgba(117, 141, 166, 0.25);
        z-index: 10000;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
        animation: webchatSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes webchatSlideUp {
        from {
            opacity: 0;
            transform: translateY(30px) scale(0.96);
        }
        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    .webchat-floating-header {
        background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        user-select: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .webchat-header-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.875rem;
        font-weight: 600;
        color: #f8fafc;
    }

    .webchat-status-dot {
        width: 9px;
        height: 9px;
        background-color: #22c55e;
        border-radius: 50%;
        display: inline-block;
        box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
    }

    .webchat-status-dot.pulse {
        animation: pulseDot 2s infinite;
    }

    @keyframes pulseDot {
        0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
        70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(34, 197, 94, 0); }
        100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
    }

    .webchat-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .webchat-btn-action {
        background: rgba(255, 255, 255, 0.12);
        border: none;
        color: #ffffff;
        width: 28px;
        height: 28px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 0.8125rem;
        transition: all 0.2s ease;
    }

    .webchat-btn-action:hover {
        background: rgba(255, 255, 255, 0.25);
        transform: translateY(-1px);
    }

    .webchat-floating-body {
        flex: 1;
        width: 100%;
        height: 100%;
        position: relative;
        background: #ffffff;
    }

    .webchat-floating-body iframe {
        width: 100% !important;
        height: 100% !important;
        border: none !important;
        display: block;
    }

    /* Barra Minimizada no Canto Inferior Direito */
    .webchat-minimized-bar {
        position: fixed;
        bottom: 25px;
        right: 25px;
        background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);
        color: #ffffff;
        padding: 10px 18px;
        border-radius: 30px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
        font-size: 0.875rem;
        font-weight: 500;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        border: 1px solid rgba(255, 255, 255, 0.15);
        animation: webchatSlideUp 0.3s ease;
    }

    .webchat-minimized-bar:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
    }

    .webchat-minimized-close {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.7);
        margin-left: 6px;
        padding: 2px 4px;
        cursor: pointer;
        font-size: 0.75rem;
        border-radius: 50%;
        transition: color 0.2s;
    }

    .webchat-minimized-close:hover {
        color: #ffffff;
    }
</style>

<!-- Barra Minimizada no Canto Inferior Direito -->
<div id="webchatMinimizedBar" class="webchat-minimized-bar" style="display: none;">
    <span class="webchat-status-dot pulse"></span>
    <i class="fas fa-comments"></i>
    <span class="webchat-minimized-text">Suporte Webchat</span>
    <button type="button" class="webchat-minimized-close" id="btnCloseMinimizedBar" title="Fechar">
        <i class="fas fa-times"></i>
    </button>
</div>

<!-- Container do Webchat Canto Direito Inferior com Minimizar -->
<div id="webchatFloatingWrapper" class="webchat-floating-wrapper" style="display: none;">
    <div class="webchat-floating-header">
        <div class="webchat-header-title">
            <span class="webchat-status-dot"></span>
            <i class="fas fa-headset"></i>
            <span>Suporte Online</span>
        </div>
        <div class="webchat-header-actions">
            <button type="button" class="webchat-btn-action" id="btnMinimizeWebchat" title="Minimizar">
                <i class="fas fa-minus"></i>
            </button>
            <button type="button" class="webchat-btn-action" id="btnCloseWebchat" title="Fechar">
                <i class="fas fa-times"></i>
            </button>
        </div>
    </div>
    <div class="webchat-floating-body" id="webchatFloatingBody">
        <iframe
            id="h-widget-iframe"
            src="https://webchat.flw.chat/wc/w/site-xkey-webchat-6f7394"
            frameborder="0"
            width="100%"
            height="100%"
            allow="microphone; camera; clipboard-write">
        </iframe>
    </div>
</div>
