package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.MensagemContato;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.TipoDesconto;
import guinacar.guinacarautomotive.model.Usuario;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final DateTimeFormatter DATA_FMT_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    public record ProdutoEmailOferta(
            String nome,
            String fabricante,
            String slug,
            String imagemUrl,
            BigDecimal precoOriginal,
            BigDecimal precoPromocional,
            int descontoPercentual
    ) {}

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

    // ==================== E-MAIL HTML PROMOCIONAL — CLUBE GUINACAR ====================

    public String gerarAssuntoPromocaoClube(Promocao promocao) {
        String desconto = promocao.getTipoDesconto() == TipoDesconto.PERCENTUAL
                ? promocao.getValorDesconto().stripTrailingZeros().toPlainString() + "% OFF"
                : formatarMoeda(promocao.getValorDesconto()) + " OFF";
        String prefixo = promocao.isExclusivaClube() ? "★ Clube GuinaCar" : "Oferta GuinaCar";
        return prefixo + ": " + promocao.getNome() + " (" + desconto + ")";
    }

    public String gerarHtmlEmailPromocaoClube(String nomeCliente, Promocao promocao, List<ProdutoEmailOferta> produtos) {
        String primeiroNome = (nomeCliente != null && !nomeCliente.isBlank())
                ? nomeCliente.trim().split("\\s+")[0]
                : "Cliente";
        String descontoDestaque = promocao.getTipoDesconto() == TipoDesconto.PERCENTUAL
                ? promocao.getValorDesconto().stripTrailingZeros().toPlainString() + "% OFF"
                : formatarMoeda(promocao.getValorDesconto()) + " DE DESCONTO";
        String badge = promocao.getBadge() != null && !promocao.getBadge().isBlank()
                ? promocao.getBadge()
                : (promocao.isExclusivaClube() ? "CLUBE GUINACAR" : "OFERTA");
        String mensagemCustom = promocao.getMensagemEmail() != null && !promocao.getMensagemEmail().isBlank()
                ? escapeHtml(promocao.getMensagemEmail()).replace("\n", "<br/>")
                : (promocao.isExclusivaClube()
                        ? "Por ser um <strong>Cliente Clube GuinaCar</strong> cadastrado em nossa loja, você tem acesso antecipado e exclusivo a estas ofertas especiais selecionadas para o seu veículo!"
                        : "Confira as peças automotivas selecionadas com desconto especial na GuinaCar Automotive!");
        String validadeHtml = promocao.getDataFim() != null
                ? "<p style=\"margin:12px 0 0;font-size:13px;color:#fbbf24;font-weight:700;\">Oferta válida até "
                  + promocao.getDataFim().format(DATA_FMT_BR) + " ou enquanto durarem os estoques.</p>"
                : "<p style=\"margin:12px 0 0;font-size:13px;color:#a1a1aa;\">Oferta por tempo limitado ou enquanto durarem os estoques.</p>";

        StringBuilder cards = new StringBuilder();
        for (ProdutoEmailOferta prod : produtos) {
            String link = frontendUrl + "/produto/" + prod.slug();
            String imgHtml = (prod.imagemUrl() != null && !prod.imagemUrl().isBlank())
                    ? "<img src=\"" + escapeHtml(prod.imagemUrl()) + "\" alt=\"" + escapeHtml(prod.nome())
                      + "\" width=\"110\" height=\"110\" style=\"display:block;width:110px;height:110px;object-fit:cover;border-radius:8px;border:1px solid #2a2a30;background:#111114;\" />"
                    : "<div style=\"width:110px;height:110px;border-radius:8px;background:#18181b;border:1px solid #2a2a30;color:#71717a;font-size:12px;text-align:center;line-height:110px;\">GuinaCar</div>";

            cards.append("""
                    <tr>
                      <td style="padding:12px 0;border-bottom:1px solid #27272a;">
                        <table width="100%%" cellpadding="0" cellspacing="0" border="0">
                          <tr>
                            <td width="126" valign="top" style="padding-right:14px;">
                              <a href="%s" style="text-decoration:none;">%s</a>
                            </td>
                            <td valign="top">
                              <div style="font-size:11px;color:#a1a1aa;text-transform:uppercase;letter-spacing:1px;margin-bottom:3px;">%s</div>
                              <div style="font-size:16px;font-weight:700;color:#ffffff;margin-bottom:8px;line-height:1.3;">
                                <a href="%s" style="color:#ffffff;text-decoration:none;">%s</a>
                              </div>
                              <div style="margin-bottom:10px;">
                                <span style="font-size:13px;color:#71717a;text-decoration:line-through;margin-right:8px;">%s</span>
                                <span style="font-size:20px;font-weight:800;color:#4ade80;">%s</span>
                                <span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#e0122a;color:#ffffff;font-size:11px;font-weight:700;">-%d%%</span>
                              </div>
                              <a href="%s" style="display:inline-block;padding:8px 16px;border-radius:6px;background:#e0122a;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
                                Ver Oferta na Loja &rarr;
                              </a>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    """.formatted(
                    link,
                    imgHtml,
                    escapeHtml(prod.fabricante() != null ? prod.fabricante() : "GuinaCar"),
                    link,
                    escapeHtml(prod.nome()),
                    formatarMoeda(prod.precoOriginal()),
                    formatarMoeda(prod.precoPromocional()),
                    prod.descontoPercentual(),
                    link
            ));
        }

        String seloClube = promocao.isExclusivaClube()
                ? "<div style=\"display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(245,158,11,0.18);border:1px solid #f59e0b;color:#fcd34d;font-size:11px;font-weight:800;letter-spacing:1px;margin-bottom:10px;\">&#9733; EXCLUSIVO CLIENTE CLUBE GUINACAR</div>"
                : "<div style=\"display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(224,18,42,0.18);border:1px solid #e0122a;color:#fca5a5;font-size:11px;font-weight:800;letter-spacing:1px;margin-bottom:10px;\">" + escapeHtml(badge) + "</div>";

        return """
                <!DOCTYPE html>
                <html lang="pt-BR">
                <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
                <body style="margin:0;padding:0;background:#09090b;font-family:Arial,Helvetica,sans-serif;color:#f4f4f5;">
                  <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="background:#09090b;padding:24px 12px;">
                    <tr>
                      <td align="center">
                        <table width="620" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;width:100%%;background:#121216;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
                          <tr>
                            <td style="background:#0b0b0e;padding:22px 26px;border-bottom:2px solid #e0122a;text-align:center;">
                              <div style="font-size:22px;font-weight:900;letter-spacing:2px;color:#ffffff;">GUINACAR <span style="color:#e0122a;">AUTOMOTIVE</span></div>
                              <div style="font-size:11px;color:#a1a1aa;letter-spacing:1.5px;margin-top:4px;">CLUBE GUINACAR &bull; OFERTAS PARA CLIENTES CADASTRADOS</div>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:26px;">
                              %s
                              <h1 style="margin:0 0 8px;font-size:24px;color:#ffffff;line-height:1.25;">%s</h1>
                              <div style="font-size:18px;font-weight:800;color:#4ade80;margin-bottom:14px;">%s em peças selecionadas</div>
                              <p style="margin:0 0 10px;font-size:14px;color:#e4e4e7;line-height:1.6;">Olá, <strong>%s</strong>!</p>
                              <p style="margin:0;font-size:14px;color:#d4d4d8;line-height:1.6;">%s</p>
                              %s
                              <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
                                %s
                              </table>
                              <div style="text-align:center;margin-top:26px;">
                                <a href="%s/catalogo" style="display:inline-block;padding:13px 28px;border-radius:8px;background:#e0122a;color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;letter-spacing:0.5px;">
                                  ACESSAR TODAS AS OFERTAS NA LOJA
                                </a>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#0b0b0e;padding:18px 26px;border-top:1px solid #27272a;text-align:center;font-size:12px;color:#71717a;line-height:1.5;">
                              Você recebeu este e-mail por fazer parte do <strong>Clube GuinaCar</strong> (cliente cadastrado na loja GuinaCar Automotive).<br/>
                              Para aproveitar os preços exclusivos do clube, faça login com seu e-mail cadastrado em <a href="%s/login" style="color:#e0122a;text-decoration:none;">%s</a>.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                seloClube,
                escapeHtml(promocao.getNome()),
                escapeHtml(descontoDestaque),
                escapeHtml(primeiroNome),
                mensagemCustom,
                validadeHtml,
                cards.toString(),
                frontendUrl,
                frontendUrl,
                frontendUrl
        );
    }

    public int enviarEmailPromocaoClubeEmLote(List<Usuario> clientes, Promocao promocao, List<ProdutoEmailOferta> produtos) {
        if (clientes == null || clientes.isEmpty() || promocao == null || produtos == null || produtos.isEmpty()) {
            return 0;
        }
        String assunto = gerarAssuntoPromocaoClube(promocao);
        if (!isSmtpConfigurado()) {
            log.info("[Clube GuinaCar — SMTP não configurado] Campanha '{}' pronta para {} cliente(s). Assunto: {}",
                    promocao.getNome(), clientes.size(), assunto);
            return 0;
        }

        List<Usuario> copiaClientes = List.copyOf(clientes);
        List<ProdutoEmailOferta> copiaProdutos = List.copyOf(produtos);
        CompletableFuture.runAsync(() -> {
            int ok = 0;
            for (Usuario cli : copiaClientes) {
                try {
                    String html = gerarHtmlEmailPromocaoClube(cli.getNome(), promocao, copiaProdutos);
                    MimeMessage mime = mailSender.createMimeMessage();
                    MimeMessageHelper helper = new MimeMessageHelper(mime, true, "UTF-8");
                    helper.setFrom(mailUsername);
                    helper.setTo(cli.getEmail());
                    helper.setSubject(assunto);
                    helper.setText(html, true);
                    mailSender.send(mime);
                    ok++;
                } catch (Exception e) {
                    log.error("Falha ao enviar e-mail promocional Clube GuinaCar para {}: {}", cli.getEmail(), e.getMessage());
                }
            }
            log.info("Disparo Clube GuinaCar '{}': {}/{} e-mail(s) enviado(s) com sucesso.", promocao.getNome(), ok, copiaClientes.size());
        });
        return copiaClientes.size();
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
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
