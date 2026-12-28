package guinacar.guinacarautomotive.model;

public enum TipoContextoChat {
    PEDIDO,
    ORDEM_SERVICO,
    ATENDIMENTO_LOJA,
    ATENDIMENTO_OFICINA;

    public boolean isOficina() {
        return this == ORDEM_SERVICO || this == ATENDIMENTO_OFICINA;
    }

    public boolean isAtendimentoGeral() {
        return this == ATENDIMENTO_LOJA || this == ATENDIMENTO_OFICINA;
    }

    /**
     * Canal de configuração de auto-atendimento compartilhado (PEDIDO para Loja, ORDEM_SERVICO para Oficina).
     */
    public TipoContextoChat configCanalBase() {
        return isOficina() ? ORDEM_SERVICO : PEDIDO;
    }
}
