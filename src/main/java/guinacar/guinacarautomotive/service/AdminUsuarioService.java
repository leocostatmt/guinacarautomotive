package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.admin.AdminAtualizarUsuarioRequest;
import guinacar.guinacarautomotive.dto.admin.AdminCriarUsuarioRequest;
import guinacar.guinacarautomotive.dto.admin.AdminUsuarioResponse;
import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.EnderecoRepository;
import guinacar.guinacarautomotive.repository.FavoritoRepository;
import guinacar.guinacarautomotive.repository.ItemCarrinhoRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AdminUsuarioService {

    private static final Pattern EMAIL_REGEX = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final UsuarioRepository usuarioRepository;
    private final EnderecoRepository enderecoRepository;
    private final FavoritoRepository favoritoRepository;
    private final ItemCarrinhoRepository itemCarrinhoRepository;
    private final PedidoRepository pedidoRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyValidator passwordPolicyValidator;
    private final CpfValidator cpfValidator;
    private final CnpjValidator cnpjValidator;

    public AdminUsuarioService(UsuarioRepository usuarioRepository,
            EnderecoRepository enderecoRepository,
            FavoritoRepository favoritoRepository,
            ItemCarrinhoRepository itemCarrinhoRepository,
            PedidoRepository pedidoRepository,
            PasswordEncoder passwordEncoder,
            PasswordPolicyValidator passwordPolicyValidator,
            CpfValidator cpfValidator,
            CnpjValidator cnpjValidator) {
        this.usuarioRepository = usuarioRepository;
        this.enderecoRepository = enderecoRepository;
        this.favoritoRepository = favoritoRepository;
        this.itemCarrinhoRepository = itemCarrinhoRepository;
        this.pedidoRepository = pedidoRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyValidator = passwordPolicyValidator;
        this.cpfValidator = cpfValidator;
        this.cnpjValidator = cnpjValidator;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminUsuarioResponse> listar(String tipo, String busca, Boolean ativo, int page, int size) {
        List<Role> roles = switch (tipo == null ? "TODOS" : tipo.trim().toUpperCase(Locale.ROOT)) {
            case "CLIENTES", "USER" -> List.of(Role.USER);
            case "FUNCIONARIOS", "EQUIPE" -> List.of(Role.FUNCIONARIO, Role.ADMIN);
            default -> List.of(Role.USER, Role.FUNCIONARIO, Role.ADMIN);
        };

        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, Sort.by("criadoEm").descending());

        String termo = busca != null ? busca.trim() : "";
        String termoDigitos = termo.replaceAll("\\D", "");
        Page<Usuario> resultado = ativo == null
                ? usuarioRepository.buscarAdminTodos(roles, termo, termoDigitos, pageable)
                : usuarioRepository.buscarAdminPorStatus(roles, ativo, termo, termoDigitos, pageable);

        return new PageResponse<>(
                resultado.getContent().stream().map(this::toResponse).toList(),
                resultado.getNumber(),
                resultado.getSize(),
                resultado.getTotalElements(),
                resultado.getTotalPages());
    }

    @Transactional
    public AdminUsuarioResponse criar(AdminCriarUsuarioRequest request) {
        Role role = parseRole(request.role());
        boolean isEquipe = role == Role.ADMIN || role == Role.FUNCIONARIO;

        String emailLimpo = normalizarEmailOpcional(request.email());
        String telLimpo = digitsOnly(request.telefone());
        String cpfLimpo = digitsOnly(request.cpf());
        String cnpjLimpo = digitsOnly(request.cnpj());

        // Se digitou 14 dígitos no campo CPF por engano, interpreta como CNPJ
        if (cnpjLimpo.isEmpty() && cpfLimpo.length() == 14) {
            cnpjLimpo = cpfLimpo;
            cpfLimpo = "";
        }

        String tipoPessoa = resolverTipoPessoa(isEquipe, request.tipoPessoa(), cnpjLimpo);

        // Validações de E-mail
        if (isEquipe && emailLimpo == null) {
            throw new RegraNegocioException("O e-mail é obrigatório para Funcionários e Administradores fazerem login.");
        }
        if (emailLimpo != null) {
            validarFormatoEmail(emailLimpo);
            if (usuarioRepository.existsByEmailIgnoreCase(emailLimpo)) {
                throw new RegraNegocioException("Este e-mail já está cadastrado.");
            }
        }

        // Validações de Telefone
        if (isEquipe && telLimpo.isEmpty()) {
            throw new RegraNegocioException("Informe o telefone do funcionário com DDD.");
        }
        if (!telLimpo.isEmpty() && (telLimpo.length() < 10 || telLimpo.length() > 11)) {
            throw new RegraNegocioException("Informe um telefone válido com DDD (10 ou 11 dígitos).");
        }

        // Validações de Documento (CPF / CNPJ)
        if (isEquipe) {
            if (cpfLimpo.isEmpty()) {
                throw new RegraNegocioException("Informe o CPF do funcionário.");
            }
            cpfValidator.validarOuLancar(cpfLimpo);
            if (usuarioRepository.existsByCpf(cpfLimpo)) {
                throw new RegraNegocioException("Este CPF já está cadastrado.");
            }
            cnpjLimpo = "";
        } else if ("PJ".equals(tipoPessoa)) {
            if (cnpjLimpo.isEmpty()) {
                throw new RegraNegocioException("Informe o CNPJ (14 dígitos) para cadastrar um cliente Pessoa Jurídica.");
            }
            cnpjValidator.validarOuLancar(cnpjLimpo);
            if (usuarioRepository.existsByCnpj(cnpjLimpo)) {
                throw new RegraNegocioException("Este CNPJ já está cadastrado.");
            }
            cpfLimpo = "";
        } else {
            // Cliente Pessoa Física: CPF é opcional para clientes presenciais/oficina, mas validado se preenchido
            if (!cpfLimpo.isEmpty()) {
                cpfValidator.validarOuLancar(cpfLimpo);
                if (usuarioRepository.existsByCpf(cpfLimpo)) {
                    throw new RegraNegocioException("Este CPF já está cadastrado.");
                }
            }
            cnpjLimpo = "";
        }

        // Validações de Senha
        String senhaFinal;
        if (isEquipe) {
            if (request.senha() == null || request.senha().isBlank()) {
                throw new RegraNegocioException("Informe a senha inicial para o funcionário acessar o sistema.");
            }
            passwordPolicyValidator.validar(request.senha());
            senhaFinal = passwordEncoder.encode(request.senha());
        } else {
            if (request.senha() != null && !request.senha().isBlank()) {
                passwordPolicyValidator.validar(request.senha());
                senhaFinal = passwordEncoder.encode(request.senha());
            } else {
                senhaFinal = passwordEncoder.encode("GcCli@" + UUID.randomUUID().toString().substring(0, 12));
            }
        }

        Usuario usuario = new Usuario();
        usuario.setNome(request.nome().trim());
        usuario.setEmail(emailLimpo);
        usuario.setTipoPessoa(tipoPessoa);
        usuario.setCpf(cpfLimpo.isEmpty() ? null : cpfLimpo);
        usuario.setCnpj(cnpjLimpo.isEmpty() ? null : cnpjLimpo);
        usuario.setRazaoSocial("PJ".equals(tipoPessoa) ? trimOrNull(request.razaoSocial()) : null);
        usuario.setInscricaoEstadual("PJ".equals(tipoPessoa) ? trimOrNull(request.inscricaoEstadual()) : null);
        usuario.setTelefone(telLimpo.isEmpty() ? null : telLimpo);
        usuario.setSenha(senhaFinal);
        usuario.setRole(role);
        usuario.setCargo(trimOrNull(request.cargo()));
        usuario.setDepartamento(trimOrNull(request.departamento()));
        usuario.setAtivo(request.ativo() == null || request.ativo());
        boolean ehMecanico = isEquipe && Boolean.TRUE.equals(request.mecanico());
        usuario.setMecanico(ehMecanico);
        usuario.setComissaoMecanicoPct(normalizarComissao(ehMecanico ? request.comissaoMecanicoPct() : BigDecimal.ZERO));

        return toResponse(usuarioRepository.save(usuario));
    }

    @Transactional
    public AdminUsuarioResponse atualizar(Long adminId, Long usuarioId, AdminAtualizarUsuarioRequest request) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        Role novoRole = parseRole(request.role());
        boolean isEquipe = novoRole == Role.ADMIN || novoRole == Role.FUNCIONARIO;
        boolean novoAtivo = request.ativo() == null ? usuario.isAtivo() : request.ativo();

        if (usuario.getRole() == Role.ADMIN && !novoAtivo) {
            throw new RegraNegocioException("Não é permitido bloquear ou desativar um usuário Administrador");
        }
        if (usuario.getId().equals(adminId) && novoRole != Role.ADMIN) {
            throw new RegraNegocioException("Você não pode remover sua própria permissão de ADMIN");
        }

        String emailLimpo = normalizarEmailOpcional(request.email());
        String telLimpo = digitsOnly(request.telefone());

        if (isEquipe && emailLimpo == null) {
            throw new RegraNegocioException("O e-mail é obrigatório para Funcionários e Administradores.");
        }
        if (emailLimpo != null) {
            validarFormatoEmail(emailLimpo);
            boolean mudouEmail = usuario.getEmail() == null || !usuario.getEmail().equalsIgnoreCase(emailLimpo);
            if (mudouEmail && usuarioRepository.existsByEmailIgnoreCase(emailLimpo)) {
                throw new RegraNegocioException("Este e-mail já está em uso por outro cadastro.");
            }
        }

        if (isEquipe && telLimpo.isEmpty()) {
            throw new RegraNegocioException("Informe o telefone do funcionário com DDD.");
        }
        if (!telLimpo.isEmpty() && (telLimpo.length() < 10 || telLimpo.length() > 11)) {
            throw new RegraNegocioException("Informe um telefone válido com DDD (10 ou 11 dígitos).");
        }

        // Atualização de CPF / CNPJ
        String cpfInput = request.cpf() != null ? digitsOnly(request.cpf()) : (usuario.getCpf() != null ? usuario.getCpf() : "");
        String cnpjInput = request.cnpj() != null ? digitsOnly(request.cnpj()) : (usuario.getCnpj() != null ? usuario.getCnpj() : "");
        if (cnpjInput.isEmpty() && cpfInput.length() == 14) {
            cnpjInput = cpfInput;
            cpfInput = "";
        }

        String tipoPessoa = resolverTipoPessoa(
                isEquipe,
                request.tipoPessoa() != null ? request.tipoPessoa() : usuario.getTipoPessoa(),
                cnpjInput
        );

        if (isEquipe) {
            if (!cpfInput.isEmpty()) {
                cpfValidator.validarOuLancar(cpfInput);
                if (!cpfInput.equals(usuario.getCpf()) && usuarioRepository.existsByCpf(cpfInput)) {
                    throw new RegraNegocioException("Este CPF já está em uso por outro cadastro.");
                }
                usuario.setCpf(cpfInput);
            }
            usuario.setTipoPessoa("PF");
            usuario.setCnpj(null);
            usuario.setRazaoSocial(null);
            usuario.setInscricaoEstadual(null);
        } else if ("PJ".equals(tipoPessoa)) {
            if (cnpjInput.isEmpty()) {
                throw new RegraNegocioException("Informe o CNPJ (14 dígitos) para cliente Pessoa Jurídica.");
            }
            cnpjValidator.validarOuLancar(cnpjInput);
            if (!cnpjInput.equals(usuario.getCnpj()) && usuarioRepository.existsByCnpj(cnpjInput)) {
                throw new RegraNegocioException("Este CNPJ já está em uso por outro cliente.");
            }
            usuario.setTipoPessoa("PJ");
            usuario.setCnpj(cnpjInput);
            usuario.setCpf(null);
            usuario.setRazaoSocial(trimOrNull(request.razaoSocial()));
            usuario.setInscricaoEstadual(trimOrNull(request.inscricaoEstadual()));
        } else {
            // Cliente PF: permite adicionar, corrigir ou limpar o CPF
            if (!cpfInput.isEmpty()) {
                cpfValidator.validarOuLancar(cpfInput);
                if (!cpfInput.equals(usuario.getCpf()) && usuarioRepository.existsByCpf(cpfInput)) {
                    throw new RegraNegocioException("Este CPF já está em uso por outro cliente.");
                }
                usuario.setCpf(cpfInput);
            } else if (request.cpf() != null) {
                usuario.setCpf(null);
            }
            usuario.setTipoPessoa("PF");
            usuario.setCnpj(null);
            usuario.setRazaoSocial(null);
            usuario.setInscricaoEstadual(null);
        }

        usuario.setNome(request.nome().trim());
        usuario.setEmail(emailLimpo);
        usuario.setTelefone(telLimpo.isEmpty() ? null : telLimpo);
        usuario.setRole(novoRole);
        usuario.setCargo(trimOrNull(request.cargo()));
        usuario.setDepartamento(trimOrNull(request.departamento()));
        usuario.setAtivo(novoAtivo);
        if (isEquipe && request.mecanico() != null) {
            usuario.setMecanico(request.mecanico());
        } else if (!isEquipe) {
            usuario.setMecanico(false);
        }
        if (isEquipe && request.comissaoMecanicoPct() != null) {
            usuario.setComissaoMecanicoPct(normalizarComissao(usuario.isMecanico() ? request.comissaoMecanicoPct() : BigDecimal.ZERO));
        } else if (!usuario.isMecanico()) {
            usuario.setComissaoMecanicoPct(BigDecimal.ZERO);
        }

        if (request.novaSenha() != null && !request.novaSenha().isBlank()) {
            passwordPolicyValidator.validar(request.novaSenha());
            usuario.setSenha(passwordEncoder.encode(request.novaSenha()));
        }

        return toResponse(usuarioRepository.save(usuario));
    }

    @Transactional
    public AdminUsuarioResponse alterarStatus(Long adminId, Long usuarioId, boolean ativo) {
        if (adminId.equals(usuarioId) && !ativo) {
            throw new RegraNegocioException("Você não pode desativar sua própria conta");
        }
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
        if (usuario.getRole() == Role.ADMIN && !ativo) {
            throw new RegraNegocioException("Não é permitido bloquear ou desativar um usuário Administrador");
        }
        usuario.setAtivo(ativo);
        return toResponse(usuarioRepository.save(usuario));
    }

    @Transactional
    public void excluir(Long adminId, Long usuarioId) {
        if (adminId.equals(usuarioId)) {
            throw new RegraNegocioException("Você não pode excluir sua própria conta de administrador");
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        if (usuario.getRole() == Role.ADMIN) {
            throw new RegraNegocioException("Não é permitido excluir um usuário Administrador");
        }

        // Remove vínculos dependentes antes de excluir o usuário para manter integridade referencial
        itemCarrinhoRepository.deleteByUsuarioId(usuarioId);
        favoritoRepository.deleteByUsuarioId(usuarioId);
        enderecoRepository.deleteByUsuarioId(usuarioId);

        List<Pedido> pedidos = pedidoRepository.findByUsuarioIdOrderByCriadoEmDesc(usuarioId);
        if (!pedidos.isEmpty()) {
            pedidoRepository.deleteAll(pedidos);
        }

        usuarioRepository.delete(usuario);
    }

    private String resolverTipoPessoa(boolean isEquipe, String rawTipo, String cnpjLimpo) {
        if (isEquipe) return "PF";
        if (rawTipo != null && "PJ".equalsIgnoreCase(rawTipo.trim())) return "PJ";
        if (cnpjLimpo != null && !cnpjLimpo.isEmpty()) return "PJ";
        return "PF";
    }

    private String normalizarEmailOpcional(String raw) {
        if (raw == null || raw.trim().isEmpty()) return null;
        return raw.trim().toLowerCase(Locale.ROOT);
    }

    private void validarFormatoEmail(String email) {
        if (!EMAIL_REGEX.matcher(email).matches()) {
            throw new RegraNegocioException("Informe um endereço de e-mail válido.");
        }
    }

    private String digitsOnly(String raw) {
        return raw == null ? "" : raw.replaceAll("\\D", "");
    }

    private Role parseRole(String raw) {
        try {
            return Role.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new RegraNegocioException("Perfil de acesso inválido. Use USER, FUNCIONARIO ou ADMIN.");
        }
    }

    private String trimOrNull(String value) {
        if (value == null || value.trim().isEmpty())
            return null;
        return value.trim();
    }

    private BigDecimal normalizarComissao(BigDecimal pct) {
        if (pct == null || pct.compareTo(BigDecimal.ZERO) < 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (pct.compareTo(new BigDecimal("100")) > 0) {
            throw new RegraNegocioException("A comissão sobre mão de obra deve estar entre 0% e 100%.");
        }
        return pct.setScale(2, RoundingMode.HALF_UP);
    }

    public AdminUsuarioResponse toResponse(Usuario u) {
        return new AdminUsuarioResponse(
                u.getId(),
                u.getNome(),
                u.getEmail(),
                u.getCpf(),
                u.getTelefone(),
                u.getRole().name(),
                u.getCargo(),
                u.getDepartamento(),
                u.isAtivo(),
                u.getCriadoEm(),
                u.isMecanico(),
                u.getComissaoMecanicoPct() != null ? u.getComissaoMecanicoPct() : BigDecimal.ZERO,
                u.getTipoPessoa(),
                u.getCnpj(),
                u.getRazaoSocial(),
                u.getInscricaoEstadual(),
                u.getFotoPerfilUrl());
    }
}
