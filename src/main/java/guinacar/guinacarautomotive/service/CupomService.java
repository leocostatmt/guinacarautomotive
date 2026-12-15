package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.marketing.CupomRequest;
import guinacar.guinacarautomotive.dto.marketing.CupomResponse;
import guinacar.guinacarautomotive.dto.marketing.CupomValidacaoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Cupom;
import guinacar.guinacarautomotive.model.TipoDesconto;
import guinacar.guinacarautomotive.repository.CupomRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class CupomService {

    private static final BigDecimal CEM = new BigDecimal("100");
    private static final BigDecimal MAX_PERCENTUAL = new BigDecimal("90");
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");

    public record CupomAplicado(String codigo, BigDecimal desconto) {}

    private final CupomRepository cupomRepository;

    public CupomService(CupomRepository cupomRepository) {
        this.cupomRepository = cupomRepository;
    }

    @Transactional(readOnly = true)
    public List<CupomResponse> listarTodos() {
        LocalDateTime agora = LocalDateTime.now();
        return cupomRepository.findAllByOrderByCriadoEmDesc()
                .stream()
                .map(c -> toResponse(c, agora))
                .toList();
    }

    @Transactional
    public CupomResponse criar(CupomRequest request) {
        String codigo = normalizarCodigo(request.codigo());
        if (cupomRepository.existsByCodigoIgnoreCase(codigo)) {
            throw new RegraNegocioException("Já existe um cupom cadastrado com o código '" + codigo + "'");
        }
        Cupom cupom = new Cupom();
        aplicarDados(cupom, request, codigo);
        Cupom salvo = cupomRepository.save(cupom);
        return toResponse(salvo, LocalDateTime.now());
    }

    @Transactional
    public CupomResponse atualizar(Long id, CupomRequest request) {
        Cupom cupom = cupomRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cupom não encontrado: id " + id));
        String codigo = normalizarCodigo(request.codigo());
        if (cupomRepository.existsByCodigoIgnoreCaseAndIdNot(codigo, id)) {
            throw new RegraNegocioException("Já existe outro cupom com o código '" + codigo + "'");
        }
        aplicarDados(cupom, request, codigo);
        Cupom salvo = cupomRepository.save(cupom);
        return toResponse(salvo, LocalDateTime.now());
    }

    @Transactional
    public CupomResponse alterarStatus(Long id, boolean ativo) {
        Cupom cupom = cupomRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cupom não encontrado: id " + id));
        cupom.setAtivo(ativo);
        return toResponse(cupomRepository.save(cupom), LocalDateTime.now());
    }

    @Transactional
    public void remover(Long id) {
        Cupom cupom = cupomRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cupom não encontrado: id " + id));
        cupomRepository.delete(cupom);
    }

    @Transactional(readOnly = true)
    public CupomValidacaoResponse validar(String codigoRaw, BigDecimal subtotal) {
        Cupom cupom = buscarEValidarElegibilidade(codigoRaw, subtotal);
        BigDecimal desconto = calcularDesconto(cupom, subtotal);
        return new CupomValidacaoResponse(
                cupom.getCodigo(),
                cupom.getDescricao(),
                cupom.getTipoDesconto().name(),
                cupom.getValorDesconto(),
                desconto
        );
    }

    /**
     * Valida o cupom no fechamento do pedido e incrementa o contador de usos na mesma transação.
     */
    @Transactional
    public CupomAplicado aplicarParaPedido(String codigoRaw, BigDecimal subtotal) {
        Cupom cupom = buscarEValidarElegibilidade(codigoRaw, subtotal);
        BigDecimal desconto = calcularDesconto(cupom, subtotal);
        int usos = cupom.getUsosAtuais() != null ? cupom.getUsosAtuais() : 0;
        cupom.setUsosAtuais(usos + 1);
        cupomRepository.save(cupom);
        return new CupomAplicado(cupom.getCodigo(), desconto);
    }

    /**
     * Estorna 1 utilização do cupom quando um pedido pendente é cancelado antes do pagamento.
     */
    @Transactional
    public void estornarUsoSeAplicavel(String codigoRaw) {
        if (codigoRaw == null || codigoRaw.isBlank()) {
            return;
        }
        cupomRepository.findByCodigoIgnoreCase(codigoRaw.trim()).ifPresent(cupom -> {
            int usos = cupom.getUsosAtuais() != null ? cupom.getUsosAtuais() : 0;
            if (usos > 0) {
                cupom.setUsosAtuais(usos - 1);
                cupomRepository.save(cupom);
            }
        });
    }

    private Cupom buscarEValidarElegibilidade(String codigoRaw, BigDecimal subtotal) {
        if (codigoRaw == null || codigoRaw.isBlank()) {
            throw new RegraNegocioException("Informe o código do cupom");
        }
        String codigo = codigoRaw.trim().toUpperCase().replaceAll("\\s+", "");
        Cupom cupom = cupomRepository.findByCodigoIgnoreCase(codigo)
                .orElseThrow(() -> new RegraNegocioException("Cupom '" + codigo + "' não encontrado"));

        if (!cupom.isAtivo()) {
            throw new RegraNegocioException("Este cupom está desativado no momento");
        }

        if (cupom.isExclusivoClube()) {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            boolean logado = auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
            if (!logado) {
                throw new RegraNegocioException(
                        "Este cupom é exclusivo para Clientes Clube GuinaCar. Faça login ou cadastre-se para usar.");
            }
        }

        LocalDateTime agora = LocalDateTime.now();
        if (cupom.getDataInicio() != null && agora.isBefore(cupom.getDataInicio())) {
            throw new RegraNegocioException("Este cupom ainda não entrou em vigência");
        }
        if (cupom.getDataFim() != null && agora.isAfter(cupom.getDataFim())) {
            throw new RegraNegocioException("Este cupom expirou");
        }

        int usosAtuais = cupom.getUsosAtuais() != null ? cupom.getUsosAtuais() : 0;
        if (cupom.getLimiteUso() != null && usosAtuais >= cupom.getLimiteUso()) {
            throw new RegraNegocioException("Este cupom atingiu o limite máximo de utilizações");
        }

        BigDecimal valorSubtotal = subtotal != null ? subtotal : BigDecimal.ZERO;
        if (valorSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("Adicione itens ao carrinho antes de aplicar um cupom");
        }

        BigDecimal minimo = cupom.getValorMinimoPedido() != null ? cupom.getValorMinimoPedido() : BigDecimal.ZERO;
        if (valorSubtotal.compareTo(minimo) < 0) {
            NumberFormat nf = NumberFormat.getCurrencyInstance(PT_BR);
            throw new RegraNegocioException(
                    "Valor mínimo de " + nf.format(minimo) + " em produtos para usar o cupom " + cupom.getCodigo());
        }

        return cupom;
    }

    private BigDecimal calcularDesconto(Cupom cupom, BigDecimal subtotal) {
        BigDecimal bruto = switch (cupom.getTipoDesconto()) {
            case PERCENTUAL -> subtotal.multiply(cupom.getValorDesconto())
                    .divide(CEM, 2, RoundingMode.HALF_UP);
            case VALOR_FIXO -> cupom.getValorDesconto().setScale(2, RoundingMode.HALF_UP);
        };

        if (cupom.getTipoDesconto() == TipoDesconto.PERCENTUAL
                && cupom.getDescontoMaximo() != null
                && cupom.getDescontoMaximo().compareTo(BigDecimal.ZERO) > 0
                && bruto.compareTo(cupom.getDescontoMaximo()) > 0) {
            bruto = cupom.getDescontoMaximo().setScale(2, RoundingMode.HALF_UP);
        }

        if (bruto.compareTo(subtotal) > 0) {
            bruto = subtotal.setScale(2, RoundingMode.HALF_UP);
        }
        return bruto.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private String normalizarCodigo(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new RegraNegocioException("Informe o código do cupom");
        }
        String limpo = raw.trim().toUpperCase().replaceAll("\\s+", "");
        if (!limpo.matches("^[A-Z0-9_-]{3,40}$")) {
            throw new RegraNegocioException(
                    "O código do cupom deve ter entre 3 e 40 caracteres (letras, números, hífen ou underline)");
        }
        return limpo;
    }

    private void aplicarDados(Cupom cupom, CupomRequest request, String codigo) {
        TipoDesconto tipo = parseTipoDesconto(request.tipoDesconto());
        BigDecimal valor = request.valorDesconto();

        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("O valor do desconto deve ser maior que zero");
        }
        if (tipo == TipoDesconto.PERCENTUAL && valor.compareTo(MAX_PERCENTUAL) > 0) {
            throw new RegraNegocioException("O desconto percentual do cupom não pode ultrapassar 90%");
        }

        BigDecimal valorMinimo = request.valorMinimoPedido() != null
                ? request.valorMinimoPedido().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        if (valorMinimo.compareTo(BigDecimal.ZERO) < 0) {
            throw new RegraNegocioException("O valor mínimo do pedido não pode ser negativo");
        }

        BigDecimal descontoMax = null;
        if (request.descontoMaximo() != null && request.descontoMaximo().compareTo(BigDecimal.ZERO) > 0) {
            descontoMax = request.descontoMaximo().setScale(2, RoundingMode.HALF_UP);
        }

        Integer limite = request.limiteUso();
        if (limite != null && limite < 1) {
            throw new RegraNegocioException("O limite de uso deve ser maior ou igual a 1 (ou vazio para ilimitado)");
        }

        if (request.dataInicio() != null && request.dataFim() != null
                && request.dataFim().isBefore(request.dataInicio())) {
            throw new RegraNegocioException("A data de expiração não pode ser anterior à data de início");
        }

        cupom.setCodigo(codigo);
        cupom.setDescricao(request.descricao() != null && !request.descricao().isBlank()
                ? request.descricao().trim()
                : null);
        cupom.setTipoDesconto(tipo);
        cupom.setValorDesconto(valor.setScale(2, RoundingMode.HALF_UP));
        cupom.setValorMinimoPedido(valorMinimo);
        cupom.setDescontoMaximo(tipo == TipoDesconto.PERCENTUAL ? descontoMax : null);
        cupom.setLimiteUso(limite);
        cupom.setDataInicio(request.dataInicio());
        cupom.setDataFim(request.dataFim());
        cupom.setAtivo(request.ativo() == null || request.ativo());
        cupom.setExclusivoClube(Boolean.TRUE.equals(request.exclusivoClube()));
    }

    private TipoDesconto parseTipoDesconto(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new RegraNegocioException("Informe o tipo de desconto (PERCENTUAL ou VALOR_FIXO)");
        }
        try {
            return TipoDesconto.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Tipo de desconto inválido: " + raw);
        }
    }

    private String calcularStatusVigencia(Cupom c, LocalDateTime agora) {
        if (!c.isAtivo()) return "PAUSADO";
        int usos = c.getUsosAtuais() != null ? c.getUsosAtuais() : 0;
        if (c.getLimiteUso() != null && usos >= c.getLimiteUso()) return "ESGOTADO";
        if (c.getDataInicio() != null && agora.isBefore(c.getDataInicio())) return "AGENDADO";
        if (c.getDataFim() != null && agora.isAfter(c.getDataFim())) return "EXPIRADO";
        return "ATIVO";
    }

    private CupomResponse toResponse(Cupom c, LocalDateTime agora) {
        return new CupomResponse(
                c.getId(),
                c.getCodigo(),
                c.getDescricao(),
                c.getTipoDesconto().name(),
                c.getValorDesconto(),
                c.getValorMinimoPedido() != null ? c.getValorMinimoPedido() : BigDecimal.ZERO,
                c.getDescontoMaximo(),
                c.getLimiteUso(),
                c.getUsosAtuais() != null ? c.getUsosAtuais() : 0,
                c.getDataInicio(),
                c.getDataFim(),
                c.isAtivo(),
                c.isExclusivoClube(),
                calcularStatusVigencia(c, agora),
                c.getCriadoEm()
        );
    }
}
