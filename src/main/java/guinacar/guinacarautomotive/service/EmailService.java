package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.MensagemContato;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.Usuario;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");

    private final JavaMailSender mailSender;
    private final String frontendUrl;
    private final String mailUsername;
    private final String contactNotifyEmail;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${app.frontend-url}") String frontendUrl,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${app.contact.notify-email:guinacarautomotive@guinacar.com.br}") String contactNotifyEmail
    ) {
        this.mailSender = mailSender;
        this.frontendUrl = frontendUrl;
        this.mailUsername = mailUsername != null ? mailUsername.trim() : "";
        this.contactNotifyEmail = contactNotifyEmail != null ? contactNotifyEmail.trim() : "";
    }

    public boolean isSmtpConfigurado() {
        return !mailUsername.isBlank();
    }

    /**
     * Envia o e-mail com o link de redefinição de senha.
     */
    public void enviarEmailRecuperacaoSenha(Usuario usuario, String token) {
        String link = frontendUrl + "/redefinir-senha?token=" + token;
        String corpo = """
                Olá, %s!

                Recebemos uma solicitação para redefinir sua senha na GuinaCar Automotive.

                Clique no link abaixo para criar uma nova senha (válido por 30 minutos):
                %s

                Se você não solicitou isso, pode ignorar este e-mail com segurança.

                Equipe GuinaCar Autopeças
                """.formatted(usuario.getNome(), link);

        dispararAssincrono(usuario.getEmail(), "Recuperação de senha - GuinaCar Automotive", corpo);
    }

    public void enviarEmailPedidoCriado(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());
        StringBuilder itensTxt = new StringBuilder();
        if (pedido.getItens() != null) {
            for (ItemPedido item : pedido.getItens()) {
                itensTxt.append(String.format("• %dx %s — %s%n",
                        item.getQuantidade(), item.getNome(), formatarMoeda(item.getPrecoUnitario())));
            }
        }

        String instrucaoPagamento;
        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
            instrucaoPagamento = "Seu pagamento já foi APROVADO! Em breve iniciaremos a separação das peças.";
        } else if (pedido.getCodigoPix() != null && !pedido.getCodigoPix().isBlank()) {
            instrucaoPagamento = "Seu pedido está reservado aguardando pagamento via PIX (válido por 30 minutos).\n\nCódigo PIX Copia e Cola:\n"
                    + pedido.getCodigoPix();
        } else if (pedido.getBoletoUrl() != null && !pedido.getBoletoUrl().isBlank()) {
            instrucaoPagamento = "Seu boleto bancário foi emitido. Acesse para pagar:\n" + pedido.getBoletoUrl();
        } else {
            instrucaoPagamento = "Acompanhe o status do pagamento em Meus Pedidos.";
        }

        String corpo = """
                Olá, %s!

                Recebemos seu pedido %s na GuinaCar Autopeças.

                Resumo dos itens:
                %s
                Subtotal: %s
                Frete (%s): %s
                Total: %s

                %s

                Acompanhe seu pedido em: %s/meus-pedidos

                Equipe GuinaCar Autopeças
                """.formatted(
                nome,
                numeroPedido,
                itensTxt.toString(),
                formatarMoeda(pedido.getSubtotal()),
                pedido.getTransportadora() != null ? pedido.getTransportadora() : "Entrega",
                formatarMoeda(pedido.getFrete()),
                formatarMoeda(pedido.getTotal()),
                instrucaoPagamento,
                frontendUrl
        );

        dispararAssincrono(email, "Pedido " + numeroPedido + " recebido - GuinaCar Autopeças", corpo);
    }

    public void enviarEmailPagamentoAprovado(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());

        String corpo = """
                Olá, %s!

                Ótima notícia: o pagamento do seu pedido %s (Total: %s) foi APROVADO!

                Nossa equipe já recebeu a confirmação e vai iniciar a separação e embalagem das suas peças.
                Assim que o pedido for despachado, enviaremos o código de rastreamento por aqui.

                Acompanhe em: %s/meus-pedidos

                Equipe GuinaCar Autopeças
                """.formatted(nome, numeroPedido, formatarMoeda(pedido.getTotal()), frontendUrl);

        dispararAssincrono(email, "Pagamento aprovado! Pedido " + numeroPedido + " - GuinaCar", corpo);
    }

    public void enviarEmailPedidoEnviado(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());
        String transportadora = pedido.getTransportadora() != null ? pedido.getTransportadora() : "Transportadora";
        String rastreio = pedido.getCodigoRastreio() != null ? pedido.getCodigoRastreio() : "Disponível em Meus Pedidos";

        String corpo = """
                Olá, %s!

                Seu pedido %s acabou de ser ENVIADO!

                Transportadora: %s
                Código de rastreio: %s
                Previsão de entrega: %s

                Acompanhe cada etapa da entrega em: %s/meus-pedidos

                Equipe GuinaCar Autopeças
                """.formatted(
                nome,
                numeroPedido,
                transportadora,
                rastreio,
                pedido.getPrazoEntrega() != null ? pedido.getPrazoEntrega() : "Consulte no rastreamento",
                frontendUrl
        );

        dispararAssincrono(email, "Pedido " + numeroPedido + " enviado! Rastreio: " + rastreio, corpo);
    }

    public void enviarEmailPedidoEntregue(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());

        String corpo = """
                Olá, %s!

                Seu pedido %s foi marcado como ENTREGUE.

                Esperamos que suas peças atendam perfeitamente ao seu veículo!
                Caso precise de suporte, garantia ou troca, conte com nossa equipe em %s/contato.

                Obrigado por comprar na GuinaCar Autopeças!
                """.formatted(nome, numeroPedido, frontendUrl);

        dispararAssincrono(email, "Pedido " + numeroPedido + " entregue - GuinaCar Autopeças", corpo);
    }

    public void enviarEmailPedidoCancelado(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());

        String corpo = """
                Olá, %s!

                Informamos que o pedido %s (Total: %s) foi CANCELADO.
                Se o pagamento já havia sido aprovado, o estorno foi solicitado automaticamente no meio de pagamento utilizado.

                Em caso de dúvidas, fale conosco em %s/contato.

                Equipe GuinaCar Autopeças
                """.formatted(nome, numeroPedido, formatarMoeda(pedido.getTotal()), frontendUrl);

        dispararAssincrono(email, "Pedido " + numeroPedido + " cancelado - GuinaCar Autopeças", corpo);
    }

    public void enviarEmailDevolucaoSolicitada(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());
        String motivo = pedido.getMotivoCancelamento() != null ? pedido.getMotivoCancelamento() : "Solicitação de devolução";

        String corpoCliente = """
                Olá, %s!

                Recebemos sua solicitação de devolução gratuita do pedido %s.
                Motivo informado: %s

                Nossa equipe analisará sua solicitação em até 1 dia útil e enviará as instruções de logística reversa (ou código de postagem gratuita) para devolução da peça.

                Acompanhe o status em: %s/meus-pedidos

                Equipe GuinaCar Autopeças
                """.formatted(nome, numeroPedido, motivo, frontendUrl);

        dispararAssincrono(email, "Solicitação de devolução recebida — Pedido " + numeroPedido, corpoCliente);

        if (!contactNotifyEmail.isBlank()) {
            String corpoLoja = """
                    Nova solicitação de devolução (7 dias) recebida:

                    Pedido: %s
                    Cliente: %s (%s)
                    Valor: %s
                    Motivo: %s
                    Observação: %s

                    Acesse o painel /admin/pedidos para aprovar ou analisar a devolução.
                    """.formatted(
                    numeroPedido,
                    nome,
                    email,
                    formatarMoeda(pedido.getTotal()),
                    motivo,
                    pedido.getObservacaoCancelamento() != null ? pedido.getObservacaoCancelamento() : "—"
            );
            dispararAssincrono(contactNotifyEmail, "[Devolução Solicitada] Pedido " + numeroPedido, corpoLoja);
        }
    }

    public void enviarEmailDevolucaoAprovada(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());

        String corpo = """
                Olá, %s!

                Sua devolução do pedido %s foi APROVADA e concluída!
                O estorno integral de %s foi solicitado automaticamente no mesmo meio de pagamento utilizado na compra.
                %s

                Acompanhe em: %s/meus-pedidos

                Equipe GuinaCar Autopeças
                """.formatted(
                nome,
                numeroPedido,
                formatarMoeda(pedido.getTotal()),
                pedido.getRespostaDevolucao() != null && !pedido.getRespostaDevolucao().isBlank()
                        ? "\nMensagem da loja: " + pedido.getRespostaDevolucao()
                        : "",
                frontendUrl
        );

        dispararAssincrono(email, "Devolução aprovada e estorno solicitado — Pedido " + numeroPedido, corpo);
    }

    public void enviarEmailDevolucaoRecusada(Pedido pedido) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String email = pedido.getUsuario().getEmail();
        String nome = pedido.getUsuario().getNome();
        String numeroPedido = "#" + String.format("%04d", pedido.getId());

        String corpo = """
                Olá, %s!

                Analisamos sua solicitação de devolução do pedido %s e, no momento, ela não pôde ser aprovada automaticamente.
                %s

                Caso queira enviar mais detalhes ou fotos da peça, fale direto com nossa equipe em %s/contato ou pelo WhatsApp (11) 99815-8461.

                Equipe GuinaCar Autopeças
                """.formatted(
                nome,
                numeroPedido,
                pedido.getRespostaDevolucao() != null && !pedido.getRespostaDevolucao().isBlank()
                        ? "Motivo informado pela equipe: " + pedido.getRespostaDevolucao()
                        : "",
                frontendUrl
        );

        dispararAssincrono(email, "Atualização sobre devolução — Pedido " + numeroPedido, corpo);
    }

    public void enviarEmailContatoRecebido(MensagemContato msg) {
        if (msg == null || contactNotifyEmail.isBlank()) return;
        String corpo = """
                Nova mensagem recebida pelo site GuinaCar Autopeças:

                Nome: %s
                E-mail: %s
                Protocolo: #%d

                Mensagem:
                %s
                """.formatted(msg.getNome(), msg.getEmail(), msg.getId(), msg.getMensagem());

        dispararAssincrono(contactNotifyEmail, "[Contato Site] Mensagem de " + msg.getNome(), corpo);
    }

    private void dispararAssincrono(String destinatario, String assunto, String texto) {
        if (destinatario == null || destinatario.isBlank()) return;
        if (!isSmtpConfigurado()) {
            log.info("[E-mail não enviado — SMTP não configurado] Para: {} | Assunto: {}", destinatario, assunto);
            return;
        }
        CompletableFuture.runAsync(() -> {
            try {
                SimpleMailMessage mensagem = new SimpleMailMessage();
                mensagem.setFrom(mailUsername);
                mensagem.setTo(destinatario);
                mensagem.setSubject(assunto);
                mensagem.setText(texto);
                mailSender.send(mensagem);
                log.info("E-mail enviado com sucesso para {} ({})", destinatario, assunto);
            } catch (Exception e) {
                log.error("Falha ao enviar e-mail para {} ({}): {}", destinatario, assunto, e.getMessage());
            }
        });
    }

    private String formatarMoeda(BigDecimal valor) {
        NumberFormat nf = NumberFormat.getCurrencyInstance(PT_BR);
        return nf.format(valor != null ? valor : BigDecimal.ZERO);
    }
}
