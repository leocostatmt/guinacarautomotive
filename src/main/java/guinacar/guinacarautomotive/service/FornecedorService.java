package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.admin.FornecedorDTO;
import guinacar.guinacarautomotive.dto.admin.FornecedorRequest;
import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.produto.FornecedorResumoDTO;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Fornecedor;
import guinacar.guinacarautomotive.repository.FornecedorRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FornecedorService {

    private final FornecedorRepository fornecedorRepository;
    private final ProdutoRepository produtoRepository;

    public FornecedorService(FornecedorRepository fornecedorRepository,
                             ProdutoRepository produtoRepository) {
        this.fornecedorRepository = fornecedorRepository;
        this.produtoRepository = produtoRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<FornecedorDTO> listarAdmin(String busca, Boolean ativo, int page, int size) {
        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, Sort.by(Sort.Direction.ASC, "razaoSocial"));
        Page<Fornecedor> res = fornecedorRepository.buscarAdmin(
                ativo,
                busca != null && !busca.isBlank() ? busca.trim() : null,
                pageable
        );
        List<FornecedorDTO> content = res.getContent().stream().map(this::toDTO).toList();
        return new PageResponse<>(content, res.getNumber(), res.getSize(), res.getTotalElements(), res.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<FornecedorResumoDTO> listarAtivosResumo() {
        return fornecedorRepository.findByAtivoTrueOrderByRazaoSocialAsc()
                .stream()
                .map(f -> new FornecedorResumoDTO(f.getId(), f.getNomeExibicao(), f.getCnpj(), f.getTelefone()))
                .toList();
    }

    @Transactional
    public FornecedorDTO criar(FornecedorRequest request) {
        Fornecedor fornecedor = new Fornecedor();
        aplicarDados(fornecedor, request, null);
        return toDTO(fornecedorRepository.save(fornecedor));
    }

    @Transactional
    public FornecedorDTO atualizar(Long id, FornecedorRequest request) {
        Fornecedor fornecedor = fornecedorRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Fornecedor não encontrado."));
        aplicarDados(fornecedor, request, id);
        return toDTO(fornecedorRepository.save(fornecedor));
    }

    @Transactional
    public FornecedorDTO alterarStatus(Long id, boolean ativo) {
        Fornecedor fornecedor = fornecedorRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Fornecedor não encontrado."));
        fornecedor.setAtivo(ativo);
        return toDTO(fornecedorRepository.save(fornecedor));
    }

    @Transactional
    public void remover(Long id) {
        Fornecedor fornecedor = fornecedorRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Fornecedor não encontrado."));
        long vinculados = produtoRepository.countByFornecedorId(id);
        if (vinculados > 0) {
            throw new RegraNegocioException(
                    "Não é possível excluir este fornecedor pois existem " + vinculados
                            + " produto(s) vinculados. Desative o fornecedor ou desvincule os produtos primeiro.");
        }
        fornecedorRepository.delete(fornecedor);
    }

    private void aplicarDados(Fornecedor f, FornecedorRequest req, Long editingId) {
        String razao = limpar(req.razaoSocial(), 160);
        if (razao == null || razao.length() < 2) {
            throw new RegraNegocioException("Informe a razão social do fornecedor.");
        }

        String cnpjDigits = req.cnpj() != null ? req.cnpj().replaceAll("\\D", "") : "";
        if (!cnpjDigits.isEmpty()) {
            if (cnpjDigits.length() != 14 && cnpjDigits.length() != 11) {
                throw new RegraNegocioException("Informe um CNPJ (14 dígitos) ou CPF (11 dígitos) válido.");
            }
            boolean duplicado = editingId == null
                    ? fornecedorRepository.existsByCnpj(cnpjDigits)
                    : fornecedorRepository.existsByCnpjAndIdNot(cnpjDigits, editingId);
            if (duplicado) {
                throw new RegraNegocioException("Já existe um fornecedor cadastrado com este CNPJ/CPF.");
            }
        } else {
            cnpjDigits = null;
        }

        String uf = limpar(req.estado(), 2);
        if (uf != null) uf = uf.toUpperCase();

        f.setRazaoSocial(razao);
        f.setNomeFantasia(limpar(req.nomeFantasia(), 160));
        f.setCnpj(cnpjDigits);
        f.setInscricaoEstadual(limpar(req.inscricaoEstadual(), 30));
        f.setContatoNome(limpar(req.contatoNome(), 120));
        f.setTelefone(limpar(req.telefone(), 30));
        f.setWhatsapp(limpar(req.whatsapp(), 30));
        f.setEmail(limpar(req.email(), 150));
        f.setSite(limpar(req.site(), 200));
        f.setCidade(limpar(req.cidade(), 100));
        f.setEstado(uf);
        f.setEndereco(limpar(req.endereco(), 240));
        f.setPrazoEntregaDias(req.prazoEntregaDias() != null && req.prazoEntregaDias() >= 0 ? req.prazoEntregaDias() : null);
        f.setCondicaoPagamento(limpar(req.condicaoPagamento(), 120));
        f.setObservacoes(req.observacoes() != null && !req.observacoes().isBlank() ? req.observacoes().trim() : null);
        f.setAtivo(req.ativo() == null || req.ativo());
    }

    private FornecedorDTO toDTO(Fornecedor f) {
        long qtdProdutos = produtoRepository.countByFornecedorId(f.getId());
        return new FornecedorDTO(
                f.getId(),
                f.getRazaoSocial(),
                f.getNomeFantasia(),
                f.getNomeExibicao(),
                f.getCnpj(),
                f.getInscricaoEstadual(),
                f.getContatoNome(),
                f.getTelefone(),
                f.getWhatsapp(),
                f.getEmail(),
                f.getSite(),
                f.getCidade(),
                f.getEstado(),
                f.getEndereco(),
                f.getPrazoEntregaDias(),
                f.getCondicaoPagamento(),
                f.getObservacoes(),
                f.isAtivo(),
                qtdProdutos,
                f.getCriadoEm(),
                f.getAtualizadoEm()
        );
    }

    private String limpar(String val, int max) {
        if (val == null || val.isBlank()) return null;
        String t = val.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }
}
