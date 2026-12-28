package guinacar.guinacarautomotive.dto.chat;

import jakarta.validation.constraints.Size;

/**
 * Payload para iniciar um atendimento guiado pelo botão flutuante de suporte
 * (pode ser vinculado a um Pedido/OS específico ou a um atendimento geral de Loja/Oficina).
 */
public record IniciarAtendimentoChatRequest(
        String canal,          // LOJA | OFICINA
        String contextoTipo,   // opcional: PEDIDO | ORDEM_SERVICO | ATENDIMENTO_LOJA | ATENDIMENTO_OFICINA
        Long contextoId,       // opcional: ID do pedido ou OS
        @Size(max = 80)
        String opcaoId,        // opcional: código da opção pré-definida escolhida
        @Size(max = 140)
        String assuntoTitulo,  // opcional: título do assunto escolhido
        @Size(max = 2000, message = "A mensagem deve ter no máximo 2000 caracteres")
        String mensagemInicial // opcional: mensagem digitada pelo cliente
) {}
