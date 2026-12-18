package guinacar.guinacarautomotive.model;

/**
 * Ciclo de vida completo de uma Ordem de Serviço / Orçamento no Centro Automotivo.
 */
public enum StatusOrdemServico {
    ORCAMENTO,
    AGUARDANDO_APROVACAO,
    APROVADA,
    EM_EXECUCAO,
    AGUARDANDO_PECA,
    PRONTO_RETIRADA,
    CONCLUIDA,
    CANCELADA;

    /**
     * Indica se o status exige reserva/baixa automática de peças do estoque da GuinaCar.
     */
    public boolean exigeEstoqueBaixado() {
        return this == APROVADA
                || this == EM_EXECUCAO
                || this == AGUARDANDO_PECA
                || this == PRONTO_RETIRADA
                || this == CONCLUIDA;
    }

    public boolean estaAtivaNoPatio() {
        return this != CONCLUIDA && this != CANCELADA;
    }
}
